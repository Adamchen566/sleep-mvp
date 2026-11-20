import {randomUUID} from 'node:crypto';
import {atomic,type SleepDatabase} from './db.ts';
import {digest,type User} from './auth.ts';
import {ApiError,requireValue,text} from './errors.ts';
type Row={id:string;owner_id:string|null;anonymous_hash:string|null;idempotency_key:string;payload_hash:string;kind:string;message:string;state:string;reply:string|null;resolution_json:string|null;created_at:number;updated_at:number};
const view=(row:Row)=>({id:row.id,kind:row.kind,message:row.message,state:row.state,reply:row.reply,createdAt:new Date(row.created_at).toISOString(),updatedAt:new Date(row.updated_at).toISOString(),result:row.resolution_json?JSON.parse(row.resolution_json):null});
export function feedbackService(db:SleepDatabase,now:()=>number){return {
  submit(user:User|null,input:{kind:unknown;message:unknown;idempotencyKey:unknown;receipt?:unknown}){
    const message=text(input.message,1,500,'反馈'),key=text(input.idempotencyKey,8,128,'请求标识');requireValue(['question','suggestion','quota','ai-report'].includes(String(input.kind)),'反馈类型无效');
    if(input.kind==='quota'&&!user)throw new ApiError(401,'AUTH_REQUIRED','申请次数需先登录');const receipt=user?null:text(input.receipt,32,128,'查询凭据');const anonymousHash=receipt?digest(receipt):null,payload=digest(JSON.stringify({kind:input.kind,message}));
    return atomic(db,()=>{const old=user?db.prepare('SELECT * FROM feedback WHERE owner_id=? AND idempotency_key=?').get(user.id,key):db.prepare('SELECT * FROM feedback WHERE anonymous_hash=? AND idempotency_key=?').get(anonymousHash,key);if(old){if((old as Row).payload_hash!==payload)throw new ApiError(409,'IDEMPOTENCY_CONFLICT','请求标识已被使用');return view(old as Row);}
      const id=randomUUID();db.prepare('INSERT INTO feedback(id,owner_id,anonymous_hash,idempotency_key,payload_hash,kind,message,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id,user?.id??null,anonymousHash,key,payload,input.kind,message,now(),now());return view(db.prepare('SELECT * FROM feedback WHERE id=?').get(id) as Row);});
  },
  get(user:User|null,id:string,receipt?:string){const row=db.prepare('SELECT * FROM feedback WHERE id=?').get(id) as Row|undefined;if(!row||!(user&&row.owner_id===user.id||!row.owner_id&&receipt&&row.anonymous_hash===digest(receipt)))throw new ApiError(404,'NOT_FOUND','记录不存在');return view(row);},
  list(user:User|null){if(!user)throw new ApiError(401,'AUTH_REQUIRED','请先登录');return(db.prepare('SELECT * FROM feedback WHERE owner_id=? ORDER BY created_at DESC LIMIT 100').all(user.id) as Row[]).map(view);},
  adminList(user:User){if(user.role!=='admin')throw new ApiError(403,'FORBIDDEN','无权操作');return(db.prepare('SELECT * FROM feedback ORDER BY created_at DESC LIMIT 200').all() as Row[]).map(row=>({...view(row),ownerId:row.owner_id}));},
  resolve(user:User,id:string,input:{reply:unknown;grantCount?:unknown;expiresAt?:unknown}){
    if(user.role!=='admin')throw new ApiError(403,'FORBIDDEN','无权操作');const reply=text(input.reply,1,500,'回复');const count=input.grantCount??0;requireValue(Number.isSafeInteger(count)&&Number(count)>=0,'次数必须为非负整数');const expires=count?Date.parse(String(input.expiresAt)):null;if(count)requireValue(expires!==null&&Number.isFinite(expires)&&expires>now(),'请选择未来的到期时间');
    return atomic(db,()=>{const row=db.prepare('SELECT * FROM feedback WHERE id=?').get(id) as Row|undefined;if(!row)throw new ApiError(404,'NOT_FOUND','记录不存在');const resolution={reply,grantCount:Number(count),expiresAt:expires?new Date(expires).toISOString():null};if(row.state==='resolved'){if(row.resolution_json!==JSON.stringify(resolution))throw new ApiError(409,'ALREADY_RESOLVED','申请已经处理');return view(row);}
      if(count){requireValue(row.kind==='quota'&&row.owner_id,'仅能给已登录的额度申请加次数');const grant=randomUUID();db.prepare('INSERT INTO quota_grants VALUES(?,?,?,?,?,?,?)').run(grant,id,row.owner_id,count,expires,user.id,now());db.prepare("INSERT INTO quota_buckets(id,owner_id,kind,capacity,expires_at) VALUES(?,?,'extra',?,?)").run(grant,row.owner_id,count,expires);}
      db.prepare("UPDATE feedback SET state='resolved',reply=?,resolution_json=?,updated_at=? WHERE id=?").run(reply,JSON.stringify(resolution),now(),id);db.prepare('INSERT INTO admin_actions VALUES(?,?,?,?,?)').run(randomUUID(),user.id,id,count?'grant':'reply',now());return view(db.prepare('SELECT * FROM feedback WHERE id=?').get(id) as Row);});
  },
};}
