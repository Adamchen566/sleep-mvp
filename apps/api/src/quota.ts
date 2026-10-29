import {randomUUID,createHash} from 'node:crypto';
import {readFile,realpath,stat} from 'node:fs/promises';
import {isAbsolute,relative,resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import type {SleepDatabase} from './db.ts';
import {atomic} from './db.ts';
import {ApiError,requireValue,text} from './errors.ts';
import {digest} from './auth.ts';
const execute=promisify(execFile);
type Bucket={id:string;kind:'base'|'extra';day:string|null;capacity:number;reserved:number;used:number;expires_at:number};
export type Job={id:string;owner_id:string;idempotency_key:string;payload_hash:string;kind:string;theme:string;voice_id:string;day:string;bucket_id:string;state:string;created_at:number;updated_at:number;output_id:string|null;error:string|null};
export type JobInput={kind:'knowledge'|'fiction';theme:string;voiceId:string;idempotencyKey:string};
export function beijingDay(timestamp:number){const day=new Date(timestamp+8*3600000).toISOString().slice(0,10);return {day,endsAt:Date.parse(day+'T00:00:00Z')+16*3600000};}
export function quotaService(db:SleepDatabase,now:()=>number){
  const ensure=(owner:string)=>{const {day,endsAt}=beijingDay(now());db.prepare("INSERT OR IGNORE INTO quota_buckets(id,owner_id,kind,day,capacity,expires_at) VALUES(?,?,'base',?,2,?)").run(`base:${owner}:${day}`,owner,day,endsAt);return day;};
  return {
    state(owner:string){const day=ensure(owner);const buckets=db.prepare('SELECT * FROM quota_buckets WHERE owner_id=?').all(owner) as Bucket[];const available=(b:Bucket)=>b.expires_at>now()?b.capacity-b.reserved-b.used:0;return {day,baseAvailable:buckets.filter(b=>b.kind==='base'&&b.day===day).reduce((n,b)=>n+available(b),0),extraAvailable:buckets.filter(b=>b.kind==='extra').reduce((n,b)=>n+available(b),0),reserved:buckets.reduce((n,b)=>n+b.reserved,0),grants:buckets.filter(b=>b.kind==='extra'&&b.expires_at>now()).map(b=>({id:b.id,available:available(b),expiresAt:new Date(b.expires_at).toISOString()}))};},
    reserve(owner:string,input:JobInput):Job{
      text(input.idempotencyKey,8,128,'请求标识');text(input.theme,1,500,'主题');text(input.voiceId,1,100,'声音');requireValue(['knowledge','fiction'].includes(input.kind),'请选择知识或虚构');
      const payload=digest(JSON.stringify({kind:input.kind,theme:input.theme,voiceId:input.voiceId}));
      return atomic(db,()=>{const old=db.prepare('SELECT * FROM generation_jobs WHERE owner_id=? AND idempotency_key=?').get(owner,input.idempotencyKey) as Job|undefined;if(old){if(old.payload_hash!==payload)throw new ApiError(409,'IDEMPOTENCY_CONFLICT','请求标识已被其他内容使用');return old;}
        const day=ensure(owner);const bucket=db.prepare("SELECT * FROM quota_buckets WHERE owner_id=? AND expires_at>? AND capacity>reserved+used ORDER BY CASE kind WHEN 'extra' THEN 0 ELSE 1 END,expires_at LIMIT 1").get(owner,now()) as Bucket|undefined;
        if(!bucket)throw new ApiError(429,'QUOTA_EXHAUSTED','今天的生成次数已用完');
        const updated=db.prepare('UPDATE quota_buckets SET reserved=reserved+1 WHERE id=? AND capacity>reserved+used').run(bucket.id);if(updated.changes!==1)throw new ApiError(409,'QUOTA_BUSY','请重新获取额度',true);
        const id=randomUUID();db.prepare("INSERT INTO generation_jobs(id,owner_id,idempotency_key,payload_hash,kind,theme,voice_id,day,bucket_id,state,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,'queued',?,?)").run(id,owner,input.idempotencyKey,payload,input.kind,input.theme,input.voiceId,day,bucket.id,now(),now());db.prepare("INSERT INTO quota_events VALUES(?,'reserve',?)").run(id,now());return db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job;});
    },
    get(owner:string,id:string):Job{const job=db.prepare('SELECT * FROM generation_jobs WHERE id=? AND owner_id=?').get(id,owner) as Job|undefined;if(!job)throw new ApiError(404,'NOT_FOUND','记录不存在');return job;},
    markChecking(id:string,reason:string){db.prepare("UPDATE generation_jobs SET state='checking',error=?,updated_at=? WHERE id=? AND state NOT IN ('ready','failed')").run(reason,now(),id);},
    fail(id:string,reason:string){return atomic(db,()=>{const job=db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job|undefined;if(!job)throw new ApiError(404,'NOT_FOUND','任务不存在');if(job.state==='ready'||job.state==='failed')return job;const result=db.prepare('UPDATE quota_buckets SET reserved=reserved-1 WHERE id=? AND reserved>=1').run(job.bucket_id);if(result.changes!==1)throw new ApiError(409,'LEDGER_INCONSISTENT','额度需核对');db.prepare("INSERT INTO quota_events VALUES(?,'release',?)").run(id,now());db.prepare("UPDATE generation_jobs SET state='failed',error=?,updated_at=? WHERE id=?").run(reason,now(),id);return db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job;});},
    async verifyAndSettle(id:string,file:string,audioRoot:string,ffprobe='ffprobe'){
      const job=db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job|undefined;if(!job)throw new ApiError(404,'NOT_FOUND','任务不存在');if(job.state==='ready')return job;if(job.state==='failed')throw new ApiError(409,'JOB_FAILED','任务已经结束');
      const root=await realpath(audioRoot),actual=await realpath(resolve(audioRoot,file)),part=relative(root,actual);requireValue(part!==''&&!part.startsWith('..')&&!isAbsolute(part),'音频位置无效');
      const info=await stat(actual);requireValue(info.isFile()&&info.size>128,'音频文件不完整');
      const result=await execute(ffprobe,['-v','error','-show_entries','format=duration:stream=codec_type','-of','json',actual],{timeout:10000,maxBuffer:128*1024});const probe=JSON.parse(result.stdout) as {format?:{duration?:string};streams?:{codec_type:string}[]};const duration=Number(probe.format?.duration);
      requireValue(Number.isFinite(duration)&&duration>0&&!!probe.streams?.some(s=>s.codec_type==='audio'),'音频无法播放');const sha256=createHash('sha256').update(await readFile(actual)).digest('hex');
      return atomic(db,()=>{const current=db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job;if(current.state==='ready')return current;if(current.state==='failed')throw new ApiError(409,'JOB_FAILED','任务已经结束');const changed=db.prepare('UPDATE quota_buckets SET reserved=reserved-1,used=used+1 WHERE id=? AND reserved>=1').run(current.bucket_id);if(changed.changes!==1)throw new ApiError(409,'LEDGER_INCONSISTENT','额度需核对');const asset=randomUUID();db.prepare('INSERT INTO private_assets VALUES(?,?,?,?,?,?)').run(asset,current.owner_id,part.replaceAll('\\','/'),sha256,Math.round(duration*1000),now());db.prepare("INSERT INTO quota_events VALUES(?,'settle',?)").run(id,now());db.prepare("UPDATE generation_jobs SET state='ready',output_id=?,error=NULL,updated_at=? WHERE id=?").run(asset,now(),id);return db.prepare('SELECT * FROM generation_jobs WHERE id=?').get(id) as Job;});
    },
  };
}
