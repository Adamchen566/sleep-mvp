import {describe,it,expect} from 'vitest';
import {createApplication} from '../../apps/api/src/app.ts';

const origin='http://localhost:5176',password='quiet sleep long password';

describe('self-service account deletion',()=>{
  it('deletes a signed-in account and everything it owns after the password is confirmed',async()=>{
    const f=createApplication({databasePath:':memory:',origins:[origin]});
    try{
      const signed=await f.auth.register('reader',password),headers={authorization:'Bearer '+signed.token};
      expect((await f.app.inject({method:'POST',url:'/v1/sync',headers,payload:{mode:'merge',favorites:[{contentId:'rain'}],combos:[],preferences:[]}})).statusCode).toBe(200);
      const wrong=await f.app.inject({method:'POST',url:'/v1/account/delete',headers,payload:{password:'not it'}});
      expect(wrong.statusCode).toBe(401);
      const r=await f.app.inject({method:'POST',url:'/v1/account/delete',headers,payload:{password}});
      expect(r.statusCode).toBe(200);expect(r.json()).toEqual({ok:true});
      expect((await f.app.inject({url:'/v1/me',headers})).json()).toEqual({user:null});
      expect(f.db.prepare('SELECT COUNT(*) AS n FROM favorites').get()).toEqual({n:0});
      await expect(f.auth.login('reader',password)).rejects.toThrow();
    }finally{await f.app.close();}
  });
  it('accepts username and password from the web page, and refuses other origins',async()=>{
    const f=createApplication({databasePath:':memory:',origins:[origin]});
    try{
      await f.auth.register('reader',password);
      expect((await f.app.inject({method:'POST',url:'/v1/account/delete',headers:{origin:'https://evil.invalid'},payload:{username:'reader',password}})).statusCode).toBe(403);
      const r=await f.app.inject({method:'POST',url:'/v1/account/delete',headers:{origin},payload:{username:'Reader',password}});
      expect(r.statusCode).toBe(200);
      await expect(f.auth.login('reader',password)).rejects.toThrow();
    }finally{await f.app.close();}
  });
  it('serves the privacy policy, terms and deletion page',async()=>{
    const f=createApplication({databasePath:':memory:',origins:[origin]});
    try{
      for(const [url,text] of [['/privacy','隐私政策'],['/terms','用户协议'],['/account/delete','注销']]){
        const r=await f.app.inject(url);expect(r.statusCode).toBe(200);expect(r.headers['content-type']).toContain('text/html');expect(r.body).toContain(text);
      }
    }finally{await f.app.close();}
  });
});
