import Fastify,{type FastifyReply,type FastifyRequest} from 'fastify';
import {createReadStream,existsSync,readFileSync} from 'node:fs';
import {readFile,realpath,stat} from 'node:fs/promises';
import {isAbsolute,relative,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {openDatabase,atomic} from './db.ts';
import {authService,canonicalName,digest,type Session} from './auth.ts';
import {quotaService} from './quota.ts';
import {feedbackService} from './feedback.ts';
import {syncService} from './sync.ts';
import {ApiError,record} from './errors.ts';
import {recommendationService,type RecommendationOptions,type RecommendationContent} from './recommendations.ts';
import {aiKeyService} from './aikeys.ts';
import {ratingService} from './ratings.ts';
import {chatService,type ChatOptions} from './chat.ts';

const project=fileURLToPath(new URL('../../../',import.meta.url));
export type AppOptions={databasePath?:string;audioRoot?:string;now?:()=>number;origins?:string[];production?:boolean;recommendation?:RecommendationOptions;aiKeySecret?:string;trustProxy?:string|false;releaseRoot?:string;audioPublishRoot?:string;chat?:ChatOptions};
const constantEqual=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
const cookieToken=(header:string|undefined)=>header?.split(';').map(x=>x.trim()).find(x=>x.startsWith('sleep_session='))?.slice('sleep_session='.length);
export function createApplication(options:AppOptions={}){
  const now=options.now??Date.now,production=options.production??process.env.NODE_ENV==='production';
  // APP_ORIGIN may list several origins separated by commas; the WebView origin is https://localhost on Android and capacitor://localhost on iOS.
  const configured=(process.env.APP_ORIGIN??'').split(',').map(x=>x.trim()).filter(Boolean);
  const origins=new Set(options.origins??(production?configured:[...configured,'http://localhost:5173','http://localhost:5176','http://127.0.0.1:5173','http://127.0.0.1:5176']));
  if(production&&[...origins].some(origin=>!origin.startsWith('https://')&&origin!=='capacitor://localhost'))throw new Error('Production APP_ORIGIN must use HTTPS');
  const db=openDatabase(options.databasePath??resolve(project,process.env.DATABASE_PATH??'data/sleep.db'));
  const auth=authService(db,now),quota=quotaService(db,now),feedback=feedbackService(db,now),aiKeys=aiKeyService(db,now,options.aiKeySecret);
  const fixturePath=resolve(project,'apps/client/public/audio/manifest.json');
  const fixture=existsSync(fixturePath)?JSON.parse(readFileSync(fixturePath,'utf8')) as {assets:{id:string;file:string;durationMs:number;sha256:string}[]}: {assets:[]};
  const importedPath=resolve(project,'apps/client/public/content-test/catalog.json');
  const imported=existsSync(importedPath)?JSON.parse(readFileSync(importedPath,'utf8')) as {assets:(RecommendationContent&{durationMs:number;sha256:string;source:string})[];recipes:unknown[];drafts:unknown[]}: {assets:[],recipes:[],drafts:[]};
  const sync=syncService(db,new Set([...fixture.assets,...imported.assets].map(asset=>asset.id)));
  const ratings=ratingService(db,now,new Set([...fixture.assets,...imported.assets].map(asset=>asset.id)));
  const recommendation=recommendationService(db,now,imported.assets,options.recommendation),chat=chatService(options.chat);
  const audioRoot=options.audioRoot??resolve(project,process.env.AUDIO_ROOT??'data/audio');
  // Behind a reverse proxy on the same machine every request arrives from 127.0.0.1; TRUST_PROXY=loopback reads the forwarded client address instead.
  // Only set it when that proxy overwrites X-Forwarded-For itself (Caddy does; a raw TCP tunnel does not).
  const app=Fastify({logger:false,bodyLimit:64*1024,trustProxy:options.trustProxy??(process.env.TRUST_PROXY||false)});
  const contexts=new WeakMap<FastifyRequest,Session|null>();
  const requireSession=(request:FastifyRequest)=>{const session=contexts.get(request);if(!session)throw new ApiError(401,'AUTH_REQUIRED','请先登录');return session;};
  const rate=(key:string,limit:number,windowMs:number)=>atomic(db,()=>{const hashed=digest(key),row=db.prepare('SELECT count,reset_at FROM rate_limits WHERE key=?').get(hashed) as {count:number;reset_at:number}|undefined;if(row&&row.reset_at>now()){if(row.count>=limit)throw new ApiError(429,'RATE_LIMIT','请稍后再试',true);db.prepare('UPDATE rate_limits SET count=count+1 WHERE key=?').run(hashed);}else db.prepare('INSERT INTO rate_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=1,reset_at=excluded.reset_at').run(hashed,now()+windowMs);});
  const sessionCookie=(token:string,maxAge=30*86400)=>`sleep_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${production?'; Secure':''}`;
  app.addHook('onRequest',async(request,reply)=>{
    reply.header('Cache-Control','no-store').header('X-Content-Type-Options','nosniff');
    const origin=request.headers.origin;if(origin&&origins.has(origin))reply.header('Access-Control-Allow-Origin',origin).header('Vary','Origin');
    const bearer=request.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{40,100})$/)?.[1];
    const session=auth.session(bearer??cookieToken(request.headers.cookie));contexts.set(request,session);
    if(['GET','HEAD','OPTIONS'].includes(request.method))return;
    if(!(bearer&&session)&&(!request.headers.origin||!origins.has(request.headers.origin)))throw new ApiError(403,'ORIGIN_REJECTED','请求来源无效');
    if(session&&!(bearer&&session)&&!constantEqual(String(request.headers['x-csrf-token']??''),session.csrf))throw new ApiError(403,'CSRF_REJECTED','请重新登录',true);
  });
  // Range support lets an interrupted download resume instead of starting over.
  const sendFile=async(request:FastifyRequest,reply:FastifyReply,file:string,type:string)=>{
    const size=(await stat(file)).size;
    reply.header('Accept-Ranges','bytes').type(type);
    if(!request.headers.range){reply.header('Content-Length',size);return reply.send(createReadStream(file));}
    const match=/^bytes=(\d*)-(\d*)$/.exec(request.headers.range);if(!match||!match[1]&&!match[2]){reply.code(416).header('Content-Range',`bytes */${size}`);return reply.send();}
    let start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2])),end=match[1]?(match[2]?Math.min(Number(match[2]),size-1):size-1):size-1;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){reply.code(416).header('Content-Range',`bytes */${size}`);return reply.send();}
    reply.code(206).header('Content-Range',`bytes ${start}-${end}/${size}`).header('Content-Length',end-start+1);return reply.send(createReadStream(file,{start,end}));
  };
  app.setErrorHandler((error,request,reply)=>{
    if(error instanceof ApiError){reply.status(error.status).send({code:error.code,message:error.message,requestId:request.id,retryable:error.retryable,...(error.details?{details:error.details}:{})});return;}
    const status=(error as {statusCode?:number}).statusCode;
    reply.status(status&&status<500?status:500).send({code:status&&status<500?'INVALID_INPUT':'INTERNAL_ERROR',message:status&&status<500?'输入格式不正确':'服务暂不可用',requestId:request.id,retryable:!status||status>=500});
  });
  app.options('/v1/*',(request,reply)=>{if(!request.headers.origin||!origins.has(request.headers.origin))throw new ApiError(403,'ORIGIN_REJECTED','请求来源无效');reply.code(204).header('Access-Control-Allow-Methods','GET,POST,PUT,OPTIONS').header('Access-Control-Allow-Headers','Content-Type,Authorization,X-CSRF-Token,X-Session-Transport,X-Feedback-Receipt').header('Access-Control-Max-Age','600').send();});
  app.get('/v1/health',()=>({ok:true,storage:'sqlite',generationAvailable:false,voicesReady:false,recommendation:{...recommendation.status(),userKeys:aiKeys.enabledCount()},chat:chat.status(),mode:process.env.SERVER_MODE==='formal'?'formal':'beta'}));
  app.post('/v1/recommendations',async request=>{const user=contexts.get(request)?.user;rate(`recommend:${user?.id??request.ip}`,8,60000);const owner=digest('recommend:'+(user?.id??request.ip));
    // Signed-in users use the key the administrator assigned to them, else the optional server key; anonymous callers get rules only.
    return recommendation.recommend(owner,record(request.body),user?aiKeys.access(user.id):{credential:null,reason:'login_required'});});
  // Signed-in users only, so every reply has an owner; the gateway also enforces its own per-user quotas.
  app.post('/v1/chat',async request=>{const user=requireSession(request).user;rate(`chat:${user.id}`,10,60000);rate(`chat-day:${user.id}`,100,86400000);return chat.reply(digest('chat:'+user.id),record(request.body).messages);});
  app.get('/v1/catalog',()=>({mode:'app-test',items:[...fixture.assets.map(asset=>({id:asset.id,durationMs:asset.durationMs,sha256:asset.sha256,source:'self-authored-procedural-fixture',technicalFixture:true,available:true})),...imported.assets.map(asset=>({...asset,technicalFixture:false,available:true}))],recipes:imported.recipes,drafts:imported.drafts}));
  app.get('/v1/voices',()=>({items:[],configured:false}));
  for(const action of ['register','login'] as const)app.post(`/v1/auth/${action}`,async(request,reply)=>{
    rate(`auth-ip:${request.ip}`,30,15*60000);const body=record(request.body);rate(`auth-user:${canonicalName(body.username)}`,10,15*60000);
    const result=await auth[action](body.username,body.password);
    // The Android app cannot use the SameSite cookie across origins, so it asks for the session token and sends it as a Bearer header.
    const native=request.headers['x-session-transport']==='bearer';if(!native)reply.header('Set-Cookie',sessionCookie(result.token));
    return {user:result.user,csrfToken:result.csrf,...(native?{sessionToken:result.token}:{})};
  });
  // From the app (signed in: the session names the account) or from the web page /account/delete (username and password).
  app.post('/v1/account/delete',async(request,reply)=>{rate(`delete-ip:${request.ip}`,10,15*60000);const body=record(request.body),session=contexts.get(request);
    await auth.deleteAccount(session?session.user.username:body.username,body.password);if(session)reply.header('Set-Cookie',sessionCookie('',0));return {ok:true};});
  // Privacy policy, terms and the account deletion page: store listings link to these addresses.
  for(const [path,file] of [['/privacy','privacy.html'],['/terms','terms.html'],['/account/delete','delete.html'],['/legal/legal.css','legal.css']])
    app.get(path,async(_request,reply)=>{reply.header('Cache-Control','public, max-age=300').type(file.endsWith('.css')?'text/css; charset=utf-8':'text/html; charset=utf-8');return reply.send(await readFile(resolve(project,'apps/api/public',file)));});
  app.post('/v1/auth/logout',async(request,reply)=>{auth.logout(requireSession(request));reply.header('Set-Cookie',sessionCookie('',0));return {ok:true};});
  app.get('/v1/me',request=>{const session=contexts.get(request);return session?{user:session.user,csrfToken:session.csrf}:{user:null};});
  app.get('/v1/quota',request=>quota.state(requireSession(request).user.id));
  app.get('/v1/sync',request=>sync.snapshot(requireSession(request).user.id));
  app.post('/v1/sync',request=>sync.merge(requireSession(request).user.id,record(request.body)));
  app.put('/v1/preferences',request=>{const body=record(request.body);return sync.preferences(requireSession(request).user.id,{values:body.values,version:body.version});});
  app.post('/v1/feedback',request=>{rate(`feedback:${contexts.get(request)?.user.id??request.ip}`,30,3600000);const body=record(request.body);return feedback.submit(contexts.get(request)?.user??null,{kind:body.kind,message:body.message,idempotencyKey:body.idempotencyKey,receipt:body.receipt});});
  app.get('/v1/feedback',request=>({items:feedback.list(contexts.get(request)?.user??null)}));
  app.get('/v1/feedback/:id',request=>feedback.get(contexts.get(request)?.user??null,(request.params as {id:string}).id,typeof request.headers['x-feedback-receipt']==='string'?request.headers['x-feedback-receipt']:undefined));
  app.post('/v1/ratings',request=>{rate(`rating:${contexts.get(request)?.user.id??request.ip}`,30,3600000);const body=record(request.body);return ratings.submit(contexts.get(request)?.user??null,{sessionKey:body.sessionKey,rating:body.rating,contentIds:body.contentIds,mood:body.mood,playedMs:body.playedMs});});
  app.get('/v1/admin/ratings',request=>ratings.summary(requireSession(request).user));
  app.get('/v1/admin/feedback',request=>({items:feedback.adminList(requireSession(request).user)}));
  app.post('/v1/admin/feedback/:id/resolve',request=>{const body=record(request.body);return feedback.resolve(requireSession(request).user,(request.params as {id:string}).id,{reply:body.reply,grantCount:body.grantCount,expiresAt:body.expiresAt});});
  app.post('/v1/jobs',request=>{requireSession(request);throw new ApiError(503,'GENERATION_UNAVAILABLE','语音服务尚未配置');});
  app.get('/v1/jobs',request=>({items:db.prepare('SELECT id,kind,theme,voice_id AS voiceId,state,output_id AS outputId,created_at AS createdAt,error FROM generation_jobs WHERE owner_id=? ORDER BY created_at DESC LIMIT 100').all(requireSession(request).user.id)}));
  app.get('/v1/jobs/:id',request=>{const job=quota.get(requireSession(request).user.id,(request.params as {id:string}).id);return {id:job.id,kind:job.kind,theme:job.theme,state:job.state,outputId:job.output_id,error:job.error};});
  app.get('/v1/media/:id',async(request,reply)=>{
    const user=requireSession(request).user;const asset=db.prepare('SELECT * FROM private_assets WHERE id=? AND owner_id=?').get((request.params as {id:string}).id,user.id) as {relative_path:string}|undefined;if(!asset)throw new ApiError(404,'NOT_FOUND','音频不存在');
    const root=await realpath(audioRoot),file=await realpath(resolve(audioRoot,asset.relative_path)),part=relative(root,file);if(part.startsWith('..')||isAbsolute(part))throw new ApiError(404,'NOT_FOUND','音频不存在');
    return sendFile(request,reply,file,file.endsWith('.wav')?'audio/wav':file.endsWith('.ogg')?'audio/ogg':'audio/mpeg');
  });
  // The beta's update check. tools/publish-app.mjs writes latest.json and the APK here, so a release needs no server restart.
  const releaseRoot=options.releaseRoot??resolve(project,process.env.APP_RELEASE_DIR??'data/app-releases');
  app.get('/v1/app/latest',()=>{const path=resolve(releaseRoot,'latest.json');if(!existsSync(path))return {versionCode:0,versionName:'',minSupportedCode:0,url:'',sha256:'',bytes:0,notes:''};const release=JSON.parse(readFileSync(path,'utf8')) as {versionCode:number};return {...release,url:`/v1/app/apk/${release.versionCode}`};});
  app.get('/v1/app/apk/:code',async(request,reply)=>{const code=(request.params as {code:string}).code,file=resolve(releaseRoot,`mianyu-${code}.apk`);if(!/^\d{1,9}$/.test(code)||!existsSync(file))throw new ApiError(404,'NOT_FOUND','安装包不存在');
    // A tester opening this link in a browser would otherwise get a file named after the bare version number.
    reply.header('Content-Disposition',`attachment; filename="mianyu-${code}.apk"`);return sendFile(request,reply,file,'application/vnd.android.package-archive');});
  // Spoken recordings staged by tools/publish-audio.mjs. The app downloads each one on first use; looping sounds are packaged in the app instead.
  const audioPublishRoot=options.audioPublishRoot??(process.env.AUDIO_PUBLISH_DIR?resolve(project,process.env.AUDIO_PUBLISH_DIR):null);
  app.get('/v1/audio/:name',async(request,reply)=>{const name=(request.params as {name:string}).name,file=audioPublishRoot&&resolve(audioPublishRoot,name);if(!file||!/^[0-9a-f]{64}\.(wav|mp3)$/.test(name)||!existsSync(file))throw new ApiError(404,'NOT_FOUND','音频不存在');return sendFile(request,reply,file,name.endsWith('.wav')?'audio/wav':'audio/mpeg');});
  app.addHook('onClose',async()=>{db.close();});
  return {app,db,auth,quota,feedback,sync,recommendation,aiKeys,ratings};
}
