import {atomic,type SleepDatabase} from './db.ts';
import type {User} from './auth.ts';
import {ApiError,requireValue,text} from './errors.ts';
import {MOODS} from './recommendations.ts';

export const RATINGS=['fast','ok','none'] as const;
type Row={session_key:string;owner_id:string|null;rating:string;mood:string|null;content_json:string;played_ms:number;created_at:number;updated_at:number};
const view=(row:Row)=>({sessionKey:row.session_key,rating:row.rating,mood:row.mood,contentIds:JSON.parse(row.content_json) as string[],playedMs:row.played_ms,createdAt:new Date(row.created_at).toISOString(),updatedAt:new Date(row.updated_at).toISOString()});
// Next-morning "how did last night go" answers. The random session key is the only handle, so a known key from another account is refused.
export function ratingService(db:SleepDatabase,now:()=>number,known:Set<string>){return {
  submit(user:User|null,input:{sessionKey:unknown;rating:unknown;contentIds:unknown;mood?:unknown;playedMs:unknown}){
    const key=text(input.sessionKey,16,80,'收听记录标识');requireValue(/^[A-Za-z0-9_-]+$/.test(key),'收听记录标识无效');
    requireValue((RATINGS as readonly unknown[]).includes(input.rating),'评价无效');
    const mood=input.mood??null;requireValue(mood===null||(MOODS as readonly unknown[]).includes(mood),'今晚状态无效');
    requireValue(Array.isArray(input.contentIds)&&input.contentIds.length>=1&&input.contentIds.length<=12&&input.contentIds.every(id=>typeof id==='string'&&id.length<=100),'声音列表无效');
    const ids=[...new Set(input.contentIds as string[])].filter(id=>known.has(id));requireValue(ids.length>0,'声音列表无效');
    requireValue(Number.isSafeInteger(input.playedMs)&&Number(input.playedMs)>=0&&Number(input.playedMs)<=86400000,'收听时长无效');
    return atomic(db,()=>{
      const old=db.prepare('SELECT * FROM listening_ratings WHERE session_key=?').get(key) as Row|undefined;
      if(old){if(old.owner_id!==(user?.id??null))throw new ApiError(409,'SESSION_CONFLICT','收听记录标识已被使用');db.prepare('UPDATE listening_ratings SET rating=?,updated_at=? WHERE session_key=?').run(input.rating,now(),key);}
      else db.prepare('INSERT INTO listening_ratings VALUES(?,?,?,?,?,?,?,?)').run(key,user?.id??null,input.rating,mood,JSON.stringify(ids),input.playedMs,now(),now());
      return view(db.prepare('SELECT * FROM listening_ratings WHERE session_key=?').get(key) as Row);
    });
  },
  summary(user:User,days=30){
    if(user.role!=='admin')throw new ApiError(403,'FORBIDDEN','无权操作');const since=now()-days*86400000;
    const counts=Object.fromEntries(RATINGS.map(r=>[r,0])) as Record<typeof RATINGS[number],number>;
    for(const row of db.prepare('SELECT rating,COUNT(*) AS n FROM listening_ratings WHERE updated_at>=? GROUP BY rating').all(since) as {rating:typeof RATINGS[number];n:number}[])counts[row.rating]=row.n;
    const byMood=db.prepare('SELECT COALESCE(mood,\'none\') AS mood,rating,COUNT(*) AS n FROM listening_ratings WHERE updated_at>=? GROUP BY mood,rating').all(since) as {mood:string;rating:string;n:number}[];
    return {days,total:counts.fast+counts.ok+counts.none,counts,byMood};
  },
};}
