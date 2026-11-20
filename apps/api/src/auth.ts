import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import type {SleepDatabase} from './db.ts';
import {atomic} from './db.ts';
import {ApiError,requireValue,text} from './errors.ts';
let activeHashes=0;
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export const secret=()=>randomBytes(32).toString('base64url');
export type User={id:string;username:string;role:'user'|'admin'};
type UserRow=User&{canonical:string;password_hash:string};
export type Session={user:User;csrf:string;tokenHash:string};
const userView=(user:User):User=>({id:user.id,username:user.username,role:user.role});
export function canonicalName(value:unknown){return text(value,2,32,'用户名').normalize('NFKC').trim().toLowerCase();}
async function key(password:string,salt:string):Promise<Buffer>{
  if(activeHashes>=2)throw new ApiError(429,'AUTH_BUSY','请稍后再试',true);
  activeHashes++;try{return await new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:256*1024*1024},(error,value)=>error?reject(error):resolve(value)));}finally{activeHashes--;}
}
export async function passwordHash(password:unknown){const value=text(password,1,128,'密码'),salt=randomBytes(16).toString('hex');return `scrypt$131072$8$1$${salt}$${(await key(value,salt)).toString('hex')}`;}
async function passwordMatches(password:string,encoded:string){const pieces=encoded.split('$');const salt=pieces[4]??'00000000000000000000000000000000',expected=Buffer.from(pieces[5]??'00'.repeat(64),'hex');const actual=await key(password,salt);return expected.length===actual.length&&timingSafeEqual(expected,actual);}
export function authService(db:SleepDatabase,now:()=>number){
  const mint=(user:User)=>{const token=secret(),csrf=secret();db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),user.id,csrf,now()+30*86400000);return {token,csrf,user:userView(user)};};
  return {
    async register(username:unknown,password:unknown){
      const canonical=canonicalName(username);requireValue(/^[\p{L}\p{N}_-]{2,32}$/u.test(canonical),'用户名可用文字、数字、下划线');
      const hash=await passwordHash(password);
      return atomic(db,()=>{if(db.prepare('SELECT 1 FROM users WHERE canonical=?').get(canonical))throw new ApiError(409,'USERNAME_TAKEN','用户名已被使用');
        const user:User={id:randomUUID(),username:(username as string).normalize('NFKC').trim(),role:'user'};
        db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(user.id,user.username,canonical,hash,user.role,now());
        return mint(user);});
    },
    async login(username:unknown,password:unknown){
      const canonical=canonicalName(username),value=text(password,1,128,'密码');const user=db.prepare('SELECT * FROM users WHERE canonical=?').get(canonical) as UserRow|undefined;
      const valid=await passwordMatches(value,user?.password_hash??'scrypt$131072$8$1$00000000000000000000000000000000$'+'00'.repeat(64));
      if(!user||!valid)throw new ApiError(401,'AUTH_FAILED','用户名或密码不正确');return mint(user);
    },
    session(token:string|undefined):Session|null{if(!token)return null;const tokenHash=digest(token);const row=db.prepare('SELECT u.id,u.username,u.role,s.csrf FROM sessions s JOIN users u ON u.id=s.owner_id WHERE s.token_hash=? AND s.expires_at>?').get(tokenHash,now()) as (User&{csrf:string})|undefined;return row?{user:userView(row),csrf:row.csrf,tokenHash}:null;},
    // Self-service deletion (app stores require it). The password is asked again, so a borrowed unlocked phone cannot do it.
    // Grants made to this user go with it; an account that has acted as administrator keeps its audit trail and must be handled on the server.
    async deleteAccount(username:unknown,password:unknown){
      const canonical=canonicalName(username),value=text(password,1,128,'密码');const user=db.prepare('SELECT * FROM users WHERE canonical=?').get(canonical) as UserRow|undefined;
      const valid=await passwordMatches(value,user?.password_hash??'scrypt$131072$8$1$00000000000000000000000000000000$'+'00'.repeat(64));
      if(!user||!valid)throw new ApiError(401,'AUTH_FAILED','用户名或密码不正确');
      atomic(db,()=>{
        if(db.prepare('SELECT 1 FROM admin_actions WHERE admin_id=? UNION ALL SELECT 1 FROM quota_grants WHERE admin_id=? LIMIT 1').get(user.id,user.id))throw new ApiError(409,'ADMIN_HISTORY','管理员账号请在服务器上处理');
        db.prepare('DELETE FROM quota_grants WHERE owner_id=?').run(user.id);db.prepare('DELETE FROM users WHERE id=?').run(user.id);
      });
    },
    logout(session:Session){db.prepare('DELETE FROM sessions WHERE token_hash=?').run(session.tokenHash);},
  };
}
