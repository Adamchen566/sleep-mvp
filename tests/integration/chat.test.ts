import {describe,it,expect} from 'vitest';
import {createApplication} from '../../apps/api/src/app.ts';
import {parseMessages,CHAT_LIMITS} from '../../apps/api/src/chat.ts';

const origin='http://localhost:5176',password='quiet sleep long password';
type Call={url:string;init:RequestInit};
function gateway(respond:(body:any)=>Response|Promise<Response>){
  const calls:Call[]=[];
  const fetcher=(async(url:string|URL|Request,init?:RequestInit)=>{calls.push({url:String(url),init:init!});return respond(JSON.parse(String(init!.body)));}) as typeof fetch;
  return {calls,fetcher};
}
const ok=(text:string)=>new Response(JSON.stringify({choices:[{message:{role:'assistant',content:text}}]}),{status:200,headers:{'Content-Type':'application/json'}});
async function signedIn(fetcher:typeof fetch,key='sk-gw-test'){
  const f=createApplication({databasePath:':memory:',origins:[origin],chat:{url:'https://gateway.invalid/',key,fetcher}});
  const signed=await f.auth.register('reader',password);
  return {f,headers:{authorization:'Bearer '+signed.token},user:signed.user};
}

describe('night chat through the AI gateway',()=>{
  it('relays the conversation with a system prompt, the server key and a hashed end user',async()=>{
    const g=gateway(()=>ok('  慢慢呼吸，放下今天。  '));const {f,headers,user}=await signedIn(g.fetcher);
    try{
      const r=await f.app.inject({method:'POST',url:'/v1/chat',headers,payload:{messages:[{role:'user',content:'睡不着'}]}});
      expect(r.statusCode).toBe(200);expect(r.json()).toEqual({reply:'慢慢呼吸，放下今天。',model:'chat-fast'});
      expect(g.calls[0].url).toBe('https://gateway.invalid/compat/openai/v1/chat/completions');
      expect((g.calls[0].init.headers as Record<string,string>).Authorization).toBe('Bearer sk-gw-test');
      const body=JSON.parse(String(g.calls[0].init.body));
      expect(body.model).toBe('chat-fast');expect(body.messages[0].role).toBe('system');expect(body.messages.at(-1)).toEqual({role:'user',content:'睡不着'});
      expect(body.user).toMatch(/^[0-9a-f]{64}$/);expect(body.user).not.toContain(user.id);
    }finally{await f.app.close();}
  });
  it('requires sign-in and reports an unconfigured gateway',async()=>{
    const g=gateway(()=>ok('x'));const {f,headers}=await signedIn(g.fetcher,'');
    try{
      expect((await f.app.inject({method:'POST',url:'/v1/chat',headers:{origin},payload:{messages:[{role:'user',content:'你好'}]}})).statusCode).toBe(401);
      const r=await f.app.inject({method:'POST',url:'/v1/chat',headers,payload:{messages:[{role:'user',content:'你好'}]}});
      expect(r.statusCode).toBe(503);expect(r.json().code).toBe('CHAT_UNAVAILABLE');expect(g.calls).toHaveLength(0);
      expect((await f.app.inject('/v1/health')).json().chat).toEqual({configured:false,model:'chat-fast'});
    }finally{await f.app.close();}
  });
  it('maps gateway failures without leaking upstream details',async()=>{
    let status=429;const g=gateway(()=>new Response(JSON.stringify({error:{message:'upstream secret detail'}}),{status}));const {f,headers}=await signedIn(g.fetcher);
    try{
      const payload={messages:[{role:'user',content:'你好'}]};
      let r=await f.app.inject({method:'POST',url:'/v1/chat',headers,payload});expect(r.statusCode).toBe(429);expect(r.json().code).toBe('CHAT_BUSY');
      status=401;r=await f.app.inject({method:'POST',url:'/v1/chat',headers,payload});expect(r.statusCode).toBe(503);
      status=500;r=await f.app.inject({method:'POST',url:'/v1/chat',headers,payload});expect(r.statusCode).toBe(502);expect(r.body).not.toContain('secret');
    }finally{await f.app.close();}
  });
  it('rate limits each account to ten messages a minute',async()=>{
    const g=gateway(()=>ok('嗯'));const {f,headers}=await signedIn(g.fetcher);
    try{
      const send=()=>f.app.inject({method:'POST',url:'/v1/chat',headers,payload:{messages:[{role:'user',content:'在吗'}]}});
      for(let i=0;i<10;i++)expect((await send()).statusCode).toBe(200);
      expect((await send()).statusCode).toBe(429);expect(g.calls).toHaveLength(10);
    }finally{await f.app.close();}
  });
  it('speaks as 沐离 and says which model is behind it only when configured',async()=>{
    const g=gateway(()=>ok('嗯'));
    const f=createApplication({databasePath:':memory:',origins:[origin],chat:{url:'https://gateway.invalid/',key:'k',fetcher:g.fetcher,modelLabel:'测试模型 X'}});
    const signed=await f.auth.register('reader',password);
    try{
      await f.app.inject({method:'POST',url:'/v1/chat',headers:{authorization:'Bearer '+signed.token},payload:{messages:[{role:'user',content:'你是谁'}]}});
      const prompt=JSON.parse(String(g.calls[0].init.body)).messages[0].content as string;
      expect(prompt.startsWith('你是沐离。')).toBe(true);expect(prompt).toContain('测试模型 X');expect(prompt).not.toContain('当地时间');
    }finally{await f.app.close();}
  });
  it('reads a tuned persona from the prompt file and falls back when it is missing',async()=>{
    const {mkdtempSync,writeFileSync}=await import('node:fs');const {join}=await import('node:path');const {tmpdir}=await import('node:os');
    const file=join(mkdtempSync(join(tmpdir(),'chat-')),'prompt.md');writeFileSync(file,'你叫小屿。\n');
    const g=gateway(()=>ok('嗯'));
    const f=createApplication({databasePath:':memory:',origins:[origin],chat:{url:'https://gateway.invalid/',key:'k',fetcher:g.fetcher,promptFile:file}});
    const signed=await f.auth.register('reader',password);const headers={authorization:'Bearer '+signed.token};
    try{
      await f.app.inject({method:'POST',url:'/v1/chat',headers,payload:{messages:[{role:'user',content:'你是谁'}]}});
      writeFileSync(file,'你叫阿眠。\n');
      await f.app.inject({method:'POST',url:'/v1/chat',headers,payload:{messages:[{role:'user',content:'你是谁'}]}});
      const prompts=g.calls.map(c=>JSON.parse(String(c.init.body)).messages[0].content as string);
      expect(prompts[0].startsWith('你叫小屿。')).toBe(true);expect(prompts[1].startsWith('你叫阿眠。')).toBe(true);
      expect(prompts[0]).toContain('不要猜');
    }finally{await f.app.close();}
  });
  it('validates and trims the history to the newest turns',()=>{
    expect(()=>parseMessages([])).toThrow();expect(()=>parseMessages([{role:'system',content:'x'}])).toThrow();
    expect(()=>parseMessages([{role:'user',content:'a'},{role:'assistant',content:'b'}])).toThrow(/最后一条/);
    expect(()=>parseMessages([{role:'user',content:'字'.repeat(CHAT_LIMITS.messageChars+1)}])).toThrow();
    const long='字'.repeat(CHAT_LIMITS.messageChars);
    const history=Array.from({length:CHAT_LIMITS.messages},(_,i)=>({role:i%2?'assistant':'user',content:long})).slice(0,-1).concat([{role:'user',content:'最后'}]) as any[];
    const kept=parseMessages(history);
    expect(kept.at(-1)).toEqual({role:'user',content:'最后'});
    expect(kept[0].role).toBe('user');
    expect(kept.reduce((n,m)=>n+Array.from(m.content).length,0)).toBeLessThanOrEqual(CHAT_LIMITS.totalChars);
  });
});
