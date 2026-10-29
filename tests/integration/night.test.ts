import {describe,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import {createApplication} from '../../apps/api/src/app.ts';
import {digest} from '../../apps/api/src/auth.ts';
// Tonight's mood, the "why" sentence and next-morning ratings. Provider calls are mocked; no live DeepSeek call is made here.
const origin='http://localhost:5176',secret=Buffer.alloc(32,7).toString('base64');
const reply=(content:unknown)=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(content)}}],usage:{}}),{status:200});
function fixture(provider?:()=>Response){const calls:any[]=[];const fetcher=(async(_url:string,init:RequestInit)=>{calls.push(JSON.parse(String(init.body)));return provider!();}) as unknown as typeof fetch;
  const api=createApplication({databasePath:':memory:',origins:[origin],aiKeySecret:secret,now:()=>Date.parse('2026-10-29T14:00:00Z'),recommendation:{apiKey:provider?'test-fixture-key-not-real':'',fetcher,timeoutMs:50}});return {...api,calls};}
function signIn(api:ReturnType<typeof createApplication>,name:string,role='user'){const id=randomUUID(),token=(name+'-token-').padEnd(48,'x');api.db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(id,name,name,'fixture',role,Date.now());api.db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),id,'fixture-csrf',Date.parse('2030-01-01'));return {id,token};}
const recommend=(f:ReturnType<typeof fixture>,over:Record<string,unknown>,token?:string)=>f.app.inject({method:'POST',url:'/v1/recommendations',headers:{origin,...(token?{authorization:'Bearer '+token}:{})},payload:{requestId:'req-'+randomUUID().slice(0,8),weights:{},favorites:[],current:[],recentIds:[],...over}});
const rate=(f:ReturnType<typeof fixture>,over:Record<string,unknown>,token?:string)=>f.app.inject({method:'POST',url:'/v1/ratings',headers:{origin,...(token?{authorization:'Bearer '+token}:{})},payload:{sessionKey:'session-'+'a'.repeat(24),rating:'fast',contentIds:['nature-rain-01','noise-brown-01'],mood:'racing',playedMs:1500000,...over}});

describe('tonight mood in recommendations',()=>{
  it('quiet keeps at most two softer layers and says why in Chinese',async()=>{const f=fixture();try{const r=(await recommend(f,{mood:'quiet'})).json();expect(r.source).toBe('rule');expect(r.layers.length).toBeLessThanOrEqual(2);expect(r.layers.every((l:any)=>l.gain===.3)).toBe(true);expect(r.why).toMatch(/^今晚只要安静，.*只留两层/);}finally{await f.app.close();}});
  it('racing lifts steady noise into the rule mix, and no mood keeps the old nature-first order',async()=>{const f=fixture();try{const racing=(await recommend(f,{mood:'racing'})).json(),plain=(await recommend(f,{})).json();
    expect(racing.layers.some((l:any)=>l.contentId.startsWith('noise-'))).toBe(true);expect(racing.layers[0].contentId).toMatch(/^noise-/);expect(plain.layers[0].contentId).toMatch(/^nature-/);expect(plain.why).not.toContain('今晚');}finally{await f.app.close();}});
  it('names the explicitly preferred sound first',async()=>{const f=fixture();try{const r=(await recommend(f,{weights:{'nature/ocean':95}})).json();expect(r.why).toMatch(/^以你偏好的海浪为主/);}finally{await f.app.close();}});
  it('rejects an unknown mood before any provider call',async()=>{const f=fixture(()=>reply({ids:['nature-rain-01']}));try{expect((await recommend(f,{mood:'party'},signIn(f,'mood-a').token)).statusCode).toBe(422);expect(f.calls).toHaveLength(0);}finally{await f.app.close();}});
  it('passes the mood to DeepSeek and keeps a clean "why", replacing a messy one with the rule wording',async()=>{
    const good=fixture(()=>reply({ids:['nature-rain-01'],why:'雨声均匀，适合让停不下来的念头慢慢变轻。'}));try{const r=(await recommend(good,{mood:'racing',weights:{'nature/rain':90}},signIn(good,'mood-b').token)).json();expect(r).toMatchObject({source:'deepseek',why:'雨声均匀，适合让停不下来的念头慢慢变轻。'});expect(JSON.parse(good.calls[0].messages[1].content).mood).toBe('思绪停不下来');}finally{await good.app.close();}
    const messy=fixture(()=>reply({ids:['nature-rain-01'],why:'<b>点击这里</b>'}));try{const r=(await recommend(messy,{weights:{'nature/rain':90}},signIn(messy,'mood-c').token)).json();expect(r.source).toBe('deepseek');expect(r.why).toBe('以你偏好的雨声为主。');}finally{await messy.app.close();}
  });
  it('treats a third AI pick as invalid when the mood is quiet',async()=>{const f=fixture(()=>reply({ids:['nature-rain-01','noise-pink-01','asmr-pages-01']}));try{const r=(await recommend(f,{mood:'quiet',weights:{'nature/rain':90}},signIn(f,'mood-d').token)).json();expect(r).toMatchObject({source:'rule',reason:'invalid_response'});}finally{await f.app.close();}});
});

describe('next-morning ratings',()=>{
  it('stores an anonymous rating, lets the same session change its answer, and drops unknown sound IDs',async()=>{const f=fixture();try{
    const first=await rate(f,{contentIds:['nature-rain-01','made-up']});expect(first.statusCode).toBe(200);expect(first.json()).toMatchObject({rating:'fast',mood:'racing',contentIds:['nature-rain-01'],playedMs:1500000});
    expect((await rate(f,{rating:'none'})).json().rating).toBe('none');expect(f.db.prepare('SELECT COUNT(*) AS n FROM listening_ratings').get()).toEqual({n:1});}finally{await f.app.close();}});
  it('refuses another account reusing a session key',async()=>{const f=fixture();try{const a=signIn(f,'rater-a'),b=signIn(f,'rater-b');expect((await rate(f,{},a.token)).statusCode).toBe(200);const r=await rate(f,{},b.token);expect(r.statusCode).toBe(409);expect(r.json().code).toBe('SESSION_CONFLICT');}finally{await f.app.close();}});
  it.each([
    ['an unknown rating',{rating:'great'}],['an unknown mood',{mood:'party'}],['a short session key',{sessionKey:'short'}],['no known sounds',{contentIds:['made-up']}],['a negative duration',{playedMs:-1}],['too many sounds',{contentIds:Array.from({length:13},(_,i)=>'nature-rain-0'+i)}],
  ])('rejects %s',async(_name,over)=>{const f=fixture();try{expect((await rate(f,over)).statusCode).toBe(422);}finally{await f.app.close();}});
  it('summarises the last 30 days for administrators only',async()=>{const f=fixture();try{await rate(f,{});await rate(f,{sessionKey:'session-'+'b'.repeat(24),rating:'ok',mood:null});const user=signIn(f,'plain'),admin=signIn(f,'boss','admin');
    expect((await f.app.inject({method:'GET',url:'/v1/admin/ratings',headers:{authorization:'Bearer '+user.token}})).statusCode).toBe(403);
    const summary=(await f.app.inject({method:'GET',url:'/v1/admin/ratings',headers:{authorization:'Bearer '+admin.token}})).json();expect(summary).toMatchObject({days:30,total:2,counts:{fast:1,ok:1,none:0}});expect(summary.byMood).toEqual(expect.arrayContaining([{mood:'racing',rating:'fast',n:1},{mood:'none',rating:'ok',n:1}]));}finally{await f.app.close();}});
});
