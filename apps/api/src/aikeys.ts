import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import type {SleepDatabase} from './db.ts';
import {ApiError,requireValue} from './errors.ts';
import type {RecommendationAccess} from './recommendations.ts';
// Per-user DeepSeek keys assigned by the administrator. Keys are sealed with AES-256-GCM under AI_KEY_SECRET (never stored or logged in plain text);
// the user ID is bound as associated data so a ciphertext copied onto another account will not decrypt.
export type UserCredential={apiKey:string;dailyLimit:number};
export type UserKeyRow={owner_id:string;username:string;last4:string;daily_limit:number;enabled:number;updated_at:number};
export function aiKeyService(db:SleepDatabase,now:()=>number,secret=process.env.AI_KEY_SECRET??''){
  const master=secret?Buffer.from(secret,'base64'):null;
  const sealer=()=>{if(!master||master.length!==32)throw new ApiError(500,'AI_KEY_SECRET_MISSING','服务器未配置 AI_KEY_SECRET（32 字节 base64）');return master;};
  const seal=(owner:string,value:string)=>{const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',sealer(),iv);cipher.setAAD(Buffer.from(owner));const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);return ['v1',iv,cipher.getAuthTag(),data].map(x=>typeof x==='string'?x:x.toString('base64url')).join(':');};
  const open=(owner:string,sealed:string)=>{const [version,iv,tag,data]=sealed.split(':');requireValue(version==='v1'&&!!iv&&!!tag&&!!data,'密钥记录损坏');const decipher=createDecipheriv('aes-256-gcm',sealer(),Buffer.from(iv,'base64url'));decipher.setAAD(Buffer.from(owner));decipher.setAuthTag(Buffer.from(tag,'base64url'));return Buffer.concat([decipher.update(Buffer.from(data,'base64url')),decipher.final()]).toString('utf8');};
  const limit=(value:unknown)=>{requireValue(typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=1000,'每日次数应为 0—1000 的整数');return value as number;};
  const configured=()=>!!master&&master.length===32;
  return {
    configured,
    set(owner:string,apiKey:string,dailyLimit:number){const key=apiKey.trim();requireValue(/^[\x21-\x7e]{20,200}$/.test(key),'密钥格式无效');db.prepare('INSERT INTO user_ai_keys(owner_id,ciphertext,last4,daily_limit,enabled,updated_at) VALUES(?,?,?,?,1,?) ON CONFLICT(owner_id) DO UPDATE SET ciphertext=excluded.ciphertext,last4=excluded.last4,daily_limit=excluded.daily_limit,enabled=1,updated_at=excluded.updated_at').run(owner,seal(owner,key),key.slice(-4),limit(dailyLimit),now());},
    setLimit(owner:string,dailyLimit:number){return db.prepare('UPDATE user_ai_keys SET daily_limit=?,updated_at=? WHERE owner_id=?').run(limit(dailyLimit),now(),owner).changes===1;},
    disable(owner:string){return db.prepare('UPDATE user_ai_keys SET enabled=0,updated_at=? WHERE owner_id=?').run(now(),owner).changes===1;},
    // No row: fall back to the optional server key. Disabled or unreadable row: rules only, so switching a user off really stops their AI calls.
    access(owner:string):RecommendationAccess{const row=db.prepare('SELECT ciphertext,daily_limit,enabled FROM user_ai_keys WHERE owner_id=?').get(owner) as {ciphertext:string;daily_limit:number;enabled:number}|undefined;if(!row)return {};if(!row.enabled)return {credential:null,reason:'key_disabled'};
      try{return {credential:{apiKey:open(owner,row.ciphertext),dailyLimit:row.daily_limit}};}catch{return {credential:null,reason:'key_unreadable'};}},
    list():UserKeyRow[]{return db.prepare('SELECT k.owner_id,u.username,k.last4,k.daily_limit,k.enabled,k.updated_at FROM user_ai_keys k JOIN users u ON u.id=k.owner_id ORDER BY u.username').all() as UserKeyRow[];},
    enabledCount:()=>(db.prepare('SELECT COUNT(*) AS n FROM user_ai_keys WHERE enabled=1').get() as {n:number}).n,
  };
}
