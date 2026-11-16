import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {AudioEngine,Content,Layer,PlaybackSnapshot} from '@sleep/contracts';
import {catalog,recipes,recipeLayers,manuscripts} from './data/catalog';
import {categoryKey,clamp,decodeWeights,defaults,encodeWeight,fitMix,isSpoken,prefLabel,validateScene,visual,type BubbleItem,type BubbleScene,type Point} from './data/bubble-design';
import {getLocal,setLocal} from './storage/local';
import {AccountController,type AccountState,type SavedCombo} from './services/account';
import {BubbleStage} from './components/BubbleStage';
import {Sheet} from './components/Sheet';
import {AccountPane,FeedbackPane,AdminPane} from './components/AccountTools';
import {ReadingPane} from './components/ReadingPane';
import {UpdatePane} from './components/UpdatePane';
import {Icon,Sparks,TimerWave} from './components/Visuals';
import {MAX_LAYERS} from '@sleep/playback';
import {recommend as pickTonight,moods,type Heard,type Mood} from './services/recommendations';
import {INTEREST_WEIGHT,SESSION_GAP,interests,loadMood,loadOnboarded,loadSession,ratingShift,ratings,saveMood,saveOnboarded,saveSession,shouldAsk,submitRating,type ListeningSession,type Rating} from './services/night';
import {canUpdate,findUpdate,type FoundUpdate} from './services/update';

const account=new AccountController(),sceneKey='bubble-scene:v12',heardKey='heard:v1';
const idle:PlaybackSnapshot={status:'idle',revision:0,layers:[],remainingMs:0,durationMs:1800000,previewing:false,error:null};
const moodTint:Record<Mood,string>={racing:'167 229 211',tired:'168 200 232',story:'200 184 224',quiet:'125 190 172'};
type Panel='interests'|'rating'|'menu'|'library'|'detail'|'preferences'|'account'|'feedback'|'admin'|'timer'|'saved'|'reading'|'rename'|'delete'|'vip'|'update'|'notice'|null;
const kindName:Record<string,string>={nature:'自然',noise:'噪音',asmr:'ASMR',knowledge:'知识',fiction:'故事',interview:'访谈'};
const filters:[string,string][]=[['all','全部'],['nature','自然'],['noise','噪音'],['asmr','ASMR'],['knowledge','知识'],['fiction','故事'],['interview','访谈'],['mixes','组合']];
// Draft membership benefits. Price and benefits are not approved, so the menu does not link here during the beta.
const vipRows:[string,string,string][]=[['声音库（自然、噪音、ASMR）','全部','全部'],['自定义组合','✓','✓'],['睡眠定时','15/30/60 分钟','15/30/60 分钟'],['AI 按偏好推荐','每天 3 次','每天 20 次'],['故事、知识、访谈','部分','全部'],['收藏组合','最多 5 个','不限'],['多设备云同步','—','✓'],['新声音抢先听','—','✓']];
const tint=(c:Content)=>({'--rgb':visual(c).rgb} as React.CSSProperties);
const fill=(value:number)=>({'--p':value+'%'} as React.CSSProperties);
const clock=(ms:number)=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};
const greeting=()=>{const h=new Date().getHours();return h<5?'夜深了':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好';};
function Row({label,icon,note,onClick}:{label:string;icon:string;note?:React.ReactNode;onClick:()=>void}){return <button className="list-row" onClick={onClick}><Icon name={icon} size={20}/><span className="row-label">{label}</span>{note&&<span className="row-note">{note}</span>}<Icon name="chevron" size={16}/></button>;}
export default function BubbleApp({engine}:{engine:AudioEngine}){
  const [scene,setScene]=useState<BubbleScene>(structuredClone(defaults)),sceneRef=useRef(scene),sequence=useRef(0),ready=useRef(false),needsUnlock=useRef(true);
  const [update,setUpdate]=useState<FoundUpdate|null>(null),audioRef=useRef(idle);
  const [audio,setAudio]=useState(idle),[panel,setPanel]=useState<Panel>(null),[detailId,setDetailId]=useState(''),[readingId,setReadingId]=useState('');
  const stage=useRef<HTMLElement>(null),[size,setSize]=useState({width:390,height:360});
  const [tokens,setTokens]=useState<string[]>([]),tokensRef=useRef<string[]>([]),preferenceDirty=useRef(false),[favorites,setFavorites]=useState<string[]>([]),[combos,setCombos]=useState<SavedCombo[]>([]);
  const [accountState,setAccountState]=useState<AccountState>({user:null,quota:null,syncing:false,error:null}),[feedbackKind,setFeedbackKind]=useState<string|undefined>();
  const [toast,setToast]=useState(''),[filter,setFilter]=useState('all'),[savedTab,setSavedTab]=useState('combos');
  const [editId,setEditId]=useState(''),[editName,setEditName]=useState('');
  const [recommending,setRecommending]=useState(false),recentRecommendations=useRef<string[]>([]);
  const [mood,setMood]=useState<Mood|null>(null),moodRef=useRef<Mood|null>(null),[picked,setPicked]=useState<string[]>([]);
  // The night being listened to now, and a finished one waiting for its morning rating.
  const session=useRef<ListeningSession|null>(null),lastTick=useRef(0),lastSave=useRef(0),[ratingFor,setRatingFor]=useState<ListeningSession|null>(null);
  // Which recordings this listener has already heard, so the next recommendation brings something new.
  const heard=useRef<Heard>({});
  const weights=decodeWeights(tokens),weight=(c:Content)=>weights[categoryKey(c)]??50;
  const notify=(error:unknown)=>setToast(error instanceof Error?error.message:String(error));
  const run=async(fn:()=>Promise<unknown>)=>{try{await fn();}catch(error){notify(error);}};
  const commitScene=(next:BubbleScene)=>{sceneRef.current=next;setScene(next);};
  const close=()=>setPanel(null);
  const open=(next:Exclude<Panel,null>)=>setPanel(next);
  // Changing the mix while paused only changes the mix (AC-03b); `play` is for an explicit request to hear it.
  const apply=async(requested:BubbleItem[],play=false,failed:(error:unknown)=>void=notify)=>{const active=fitMix(requested),version=++sequence.current,before=sceneRef.current,stayPaused=!play&&audioRef.current.status==='paused'&&!needsUnlock.current;const next={version:1 as const,active};commitScene(next);try{await engine.switchTo(active.map(item=>({contentId:item.id,gain:item.volume/100,loop:catalog.find(c=>c.id===item.id)!.loop})),'manual');if(version!==sequence.current)return false;if(active.length&&!stayPaused)await engine.resume();needsUnlock.current=false;return true;}catch(error){if(version===sequence.current){commitScene(before);failed(error);}return false;}};
  const setVolume=(id:string,value:number)=>{const volume=Math.round(clamp(value,0,100));commitScene({...sceneRef.current,active:sceneRef.current.active.map(item=>item.id===id?{...item,volume}:item)});void run(()=>engine.setGain(id,volume/100));};
  const setPosition=(id:string,position:Point)=>commitScene({...sceneRef.current,active:sceneRef.current.active.map(item=>item.id===id?{...item,position}:item)});
  const setPreference=(key:string,value:number)=>{const next=encodeWeight(tokensRef.current,key,value);preferenceDirty.current=true;tokensRef.current=next;setTokens(next);};
  // Only one voice can be followed at a time, so picking another spoken item takes the place of the current one.
  const toggle=(id:string)=>{const active=sceneRef.current.active,spoken=isSpoken(id);if(active.some(item=>item.id===id)){void apply(active.filter(item=>item.id!==id));return;}const replaced=spoken?active.find(item=>isSpoken(item.id)):undefined;if(!replaced&&active.length>=MAX_LAYERS){notify('最多同时播放'+MAX_LAYERS+'种声音，先移出一种');return;}void apply([...active.filter(item=>item!==replaced),{id,volume:spoken?85:45,position:null}]).then(applied=>{if(applied&&replaced)setToast('人声一次一条，已换成《'+catalog.find(c=>c.id===id)?.title+'》');});};
  // Chosen on this device from preferences, tonight's state and listening history; nothing is sent to a server or an AI service.
  // A recording that cannot be downloaded right now must not cost the listener the whole suggestion, so its bed plays without it.
  const recommend=async()=>{const active=sceneRef.current.active,result=pickTonight(catalog,{weights:decodeWeights(tokensRef.current),favorites,current:active.map(item=>({contentId:item.id,gain:item.volume/100,loop:catalog.find(c=>c.id===item.id)!.loop})),recentIds:recentRecommendations.current,mood:moodRef.current,heard:heard.current,timerMinutes:Math.round(audioRef.current.durationMs/60000)});
    if(!result.layers.length){setToast('暂时没有可推荐的声音');return;}
    recentRecommendations.current=[...new Set([...result.layers.map(l=>l.contentId),...recentRecommendations.current])].slice(0,12);
    const items=result.layers.map(layer=>({id:layer.contentId,volume:Math.round(layer.gain*100),position:null}));let unavailable=false;setRecommending(true);
    try{if(await apply(items,false,result.voiceId?()=>{unavailable=true;}:notify))setToast(result.why);else if(unavailable&&await apply(items.filter(item=>item.id!==result.voiceId)))setToast('《'+catalog.find(c=>c.id===result.voiceId)?.title+'》暂时下载不了，先放环境声');}finally{setRecommending(false);}};
  const favorite=(id:string)=>{const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];setFavorites(next);void run(()=>account.persist('favorites',next));};
  const saveCombo=()=>{if(!scene.active.length)return;const name=scene.active.map(item=>visual(catalog.find(c=>c.id===item.id)!).label).join(' · ');const next=[...combos,{id:crypto.randomUUID(),name,layers:scene.active.map(item=>({contentId:item.id,gain:item.volume/100,loop:catalog.find(c=>c.id===item.id)!.loop}))}];setCombos(next);void run(()=>account.persist('combos',next));setToast('组合已保存');};
  const useLayers=(layers:Layer[])=>{void apply(layers.map(l=>({id:l.contentId,volume:Math.round(l.gain*100),position:null})),true);close();};
  const playing=audio.status==='playing'||audio.status==='loading';
  // Pausing also abandons a download in progress. Play then re-applies the mix if the engine did not end up holding it, which is also the retry after a failed download.
  const togglePlay=()=>void run(async()=>{if(playing){sequence.current++;needsUnlock.current=false;await engine.pause();return;}const active=sceneRef.current.active;if(!active.length){open('library');return;}if(audioRef.current.layers.map(l=>l.contentId).join()!==active.map(item=>item.id).join()){await apply(active,true);return;}await engine.resume();needsUnlock.current=false;});
  // Picking tonight's state asks for a fresh mix right away; tapping it again just clears it.
  const chooseMood=(next:Mood)=>{const value=moodRef.current===next?null:next;moodRef.current=value;setMood(value);void saveMood(value).catch(()=>{});if(value)void recommend();};
  const shiftWeights=(changes:[string,number][])=>{let next=tokensRef.current;const current=decodeWeights(next);for(const [key,delta] of changes)next=encodeWeight(next,key,clamp((current[key]??50)+delta,0,100));preferenceDirty.current=true;tokensRef.current=next;setTokens(next);};
  const answer=(rating:Rating|null)=>{const night=ratingFor;setRatingFor(null);close();if(!night)return;const done:ListeningSession={...night,state:rating?'rated':'skipped'};if(!session.current||session.current.key===night.key)void saveSession(done).catch(()=>{});if(!rating)return;
    shiftWeights([...new Set(night.contentIds.flatMap(id=>catalog.filter(c=>c.id===id).map(categoryKey)))].map(key=>[key,ratingShift[rating]]));void submitRating(night,rating).catch(()=>{});setToast('谢谢，之后的推荐会参考它');};
  const finishInterests=(apply:boolean)=>{void saveOnboarded().catch(()=>{});close();if(!apply||!picked.length)return;let next=tokensRef.current;for(const key of picked)next=encodeWeight(next,key,INTEREST_WEIGHT);preferenceDirty.current=true;tokensRef.current=next;setTokens(next);void recommend();};
  const dismiss=()=>{if(panel==='rating')answer(null);else if(panel==='interests')finishInterests(false);else close();};
  // Accumulates listening time for the current night from engine updates (about once a second while playing).
  const track=(value:PlaybackSnapshot)=>{const now=Date.now();if(value.status!=='playing'||!value.layers.length){if(lastTick.current){lastTick.current=0;void saveSession(session.current).catch(()=>{});void setLocal(heardKey,heard.current).catch(()=>{});}return;}
    let night=session.current;if(!night||night.state!=='open'||now-night.startedAt>SESSION_GAP){night=session.current={key:crypto.randomUUID(),startedAt:now,contentIds:[],mood:moodRef.current,playedMs:0,state:'open'};lastTick.current=0;}
    const elapsed=lastTick.current?Math.min(5000,now-lastTick.current):0;night.playedMs+=elapsed;lastTick.current=now;
    for(const layer of value.layers)if(!layer.loop&&elapsed){const item=catalog.find(c=>c.id===layer.contentId);if(item)heard.current[item.id]={at:now,ms:Math.min(item.durationMs,(heard.current[item.id]?.ms??0)+elapsed)};}
    night.contentIds=[...new Set([...night.contentIds,...value.layers.map(l=>l.contentId)])].slice(-12);if(moodRef.current)night.mood=moodRef.current;
    if(now-lastSave.current>15000){lastSave.current=now;void saveSession(night).catch(()=>{});void setLocal(heardKey,heard.current).catch(()=>{});}};
  // On launch: restore tonight's mood, then either welcome a first-time listener or ask about last night.
  const startNight=async(hasWeights:boolean)=>{const [stored,storedMood,onboarded]=await Promise.all([loadSession(),loadMood(),loadOnboarded()]).catch(()=>[null,null,true] as const);moodRef.current=storedMood;setMood(storedMood);
    if(shouldAsk(stored))setRatingFor(stored);else if(stored&&stored.state==='open'&&Date.now()-stored.startedAt<SESSION_GAP)session.current=stored;
    if(!onboarded&&!hasWeights){setPicked([]);open('interests');}else if(shouldAsk(stored))open('rating');};
  useLayoutEffect(()=>{const element=stage.current;if(!element)return;const resize=()=>setSize({width:element.clientWidth,height:element.clientHeight});resize();const observer=new ResizeObserver(resize);observer.observe(element);return()=>observer.disconnect();},[]);
  useEffect(()=>{document.body.classList.add('deep-sea');const unsubscribe=engine.subscribe(value=>{audioRef.current=value;setAudio(value);track(value);if(value.status==='playing'||value.status==='ended')needsUnlock.current=false;});const accountOff=account.subscribe(setAccountState),dataOff=account.onData(data=>{setFavorites(data.favorites.filter(id=>catalog.some(c=>c.id===id)));setCombos(data.combos);if(!preferenceDirty.current){tokensRef.current=data.preferences;setTokens(data.preferences);}});let mounted=true;
    void Promise.all([getLocal<unknown>(sceneKey,null),getLocal<string[]>('anonymous/favorites',[]),getLocal<SavedCombo[]>('anonymous/combos',[]),getLocal<string[]>('anonymous/preferences',[]),getLocal<Heard>(heardKey,{})]).catch(()=>{notify('此设备暂时无法保存，当前仍可收听');return [null,[],[],[],{}] as [unknown,string[],SavedCombo[],string[],Heard];}).then(async([saved,f,c,p,h])=>{if(!mounted)return;heard.current=h;const restored=validateScene(saved);commitScene(restored);setFavorites(f.filter(id=>catalog.some(c=>c.id===id)));setCombos(c);tokensRef.current=p;setTokens(p);ready.current=true;void startNight(p.some(t=>t.startsWith('w:')));void account.restore().catch(()=>{});void findUpdate().then(found=>{if(!mounted)return;setUpdate(found);if(found?.level==='required')open('update');}).catch(()=>{});const current=++sequence.current;await engine.switchTo(restored.active.map(item=>({contentId:item.id,gain:item.volume/100,loop:catalog.find(c=>c.id===item.id)!.loop})),'manual');if(current===sequence.current&&restored.active.length)void engine.resume().catch(()=>{});}).catch(error=>{ready.current=true;notify(error);});
    const hidden=()=>{if(document.visibilityState==='hidden'){void saveSession(session.current).catch(()=>{});void setLocal(heardKey,heard.current).catch(()=>{});}};document.addEventListener('visibilitychange',hidden);
    const unlock=()=>{if(ready.current&&needsUnlock.current&&sceneRef.current.active.length&&(engine.unlock||audioRef.current.status==='paused'))void (engine.unlock?engine.unlock():engine.resume()).catch(()=>{});};document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
    return()=>{mounted=false;unsubscribe();accountOff();dataOff();document.body.classList.remove('deep-sea');document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',hidden);};
  },[engine]);
  useEffect(()=>{if(!ready.current)return;const timer=setTimeout(()=>{void setLocal(sceneKey,scene).catch(()=>setToast('当前组合未能保存'));},180);return()=>clearTimeout(timer);},[scene]);
  useEffect(()=>{if(!ready.current||!preferenceDirty.current)return;const timer=setTimeout(()=>{preferenceDirty.current=false;void run(()=>account.persist('preferences',tokens));},300);return()=>clearTimeout(timer);},[tokens]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),Math.min(6000,1400+toast.length*110));return()=>clearTimeout(timer);},[toast]);
  const selected=scene.active.find(item=>item.id===detailId),detailContent=catalog.find(c=>c.id===detailId);
  const categories=catalog.filter((c,index)=>!!c.approval&&c.loop&&catalog.findIndex(other=>!!other.approval&&categoryKey(other)===categoryKey(c))===index);
  // The spoken topics a listener can ask for, each with one recording of that topic to take its colour from.
  const topics=interests.flatMap(([key,label])=>catalog.filter(c=>!c.loop&&!!c.approval&&categoryKey(c)===key).slice(0,1).map(c=>[key,label,c] as const));
  const activeContent=scene.active.flatMap(item=>catalog.filter(c=>c.id===item.id));
  const timed=audio.remainingMs>0&&audio.status!=='ended'&&audio.status!=='idle';
  const status=audio.error??(!scene.active.length?'从声音库挑几种喜欢的，或让眠屿按偏好推荐一组':audio.status==='playing'?(scene.active.some(x=>x.volume>0)?'声音正在轻轻流动':'此刻，留一片安静'):audio.status==='paused'?'已暂停':audio.status==='ended'?'定时已结束':audio.status==='loading'?'正在准备声音…'+(audio.progress?` ${audio.progress}%`:''):'轻触画面，让声音流动');
  const quotaText=accountState.quota?`今天还能生成 ${accountState.quota.baseAvailable+accountState.quota.extraAvailable} 次`:'已登录';
  const title=panel==='interests'?'什么能让你放空？':panel==='rating'?'早上好':panel==='menu'?'更多':panel==='library'?'声音库':panel==='detail'?(detailContent?.title??'声音设置'):panel==='preferences'?'声音偏好':panel==='account'?'账号':panel==='feedback'?'使用反馈':panel==='admin'?'处理反馈':panel==='timer'?'睡眠定时':panel==='saved'?'收藏与组合':panel==='rename'?'组合名称':panel==='delete'?'删除组合':panel==='vip'?'眠屿会员':panel==='update'?'软件更新':panel==='notice'?'内测说明':manuscripts.find(c=>c.id===readingId)?.title??'文稿';
  const ratingTitles=ratingFor?ratingFor.contentIds.flatMap(id=>catalog.filter(c=>c.id===id)).slice(0,3).map(c=>c.title).join(' · '):'';
  const dots=(layers:Layer[])=><span className="orb-stack" aria-hidden="true">{layers.slice(0,4).flatMap(l=>catalog.filter(c=>c.id===l.contentId)).map(c=><i key={c.id} style={tint(c)}/>)}</span>;
  return <>
    <Sparks/>
    <div className="app-shell">
      <header className="app-header">
        <div className="brand" aria-label="眠屿"><span className="brand-orb" aria-hidden="true"/><span aria-hidden="true">眠屿</span><span className="greeting" aria-hidden="true">· {greeting()}</span></div>
        <button className="timer-pill" aria-label={timed?'睡眠定时，剩余'+Math.ceil(audio.remainingMs/60000)+'分钟':'睡眠定时'} onClick={()=>open('timer')}><Icon name="clock" size={15}/><span aria-hidden="true">{timed?clock(audio.remainingMs):'定时'}</span></button>
        <button className="circle-button ghost" aria-label={update?'菜单：有新版本可更新':'菜单：偏好、账号与反馈'} onClick={()=>open('menu')}><Icon name="more" size={22}/>{update&&<i className="update-dot" aria-hidden="true"/>}</button>
      </header>
      <main>
        <h1 className="hero-title">沉下去，慢慢地。</h1>
        <div className="mood-row" role="group" aria-label="今晚的状态">{moods.map(([key,label])=><button key={key} className={'mood'+(mood===key?' on':'')} aria-pressed={mood===key} disabled={recommending} style={{'--rgb':moodTint[key]} as React.CSSProperties} onClick={()=>chooseMood(key)}><i aria-hidden="true"/><span>{label}</span></button>)}</div>
        <section id="soundscape" className="soundscape" ref={stage} aria-label="声音空间，气泡越大音量越大">
          <BubbleStage items={scene.active} width={size.width} height={size.height} volume={setVolume} position={setPosition} detail={item=>{setDetailId(item.id);open('detail');}}/>
          {!scene.active.length&&<div className="empty-state"><span className="empty-orb" aria-hidden="true"/><p>这里还很安静</p></div>}
        </section>
        <p className="adjust-hint" aria-hidden="true">拖动换位置 · 双指捏合调音量 · 轻点打开设置</p>
        <section className="now-card glass" aria-label="正在听">
          {activeContent.length>0&&<h2 className="now-title">{activeContent.map(c=>c.title).join(' · ')}</h2>}
          <p className={audio.error?'now-meta':audio.status==='loading'?'now-meta loading':'sr-only'} role="status">{status}</p>
          <div className="now-actions">
            <button className="btn mint grow" aria-label={playing?'暂停':scene.active.length?'播放':'添加声音'} onClick={togglePlay}><Icon name={playing?'pause':scene.active.length?'play':'plus'} size={20}/><span aria-hidden="true">{playing?'暂停':scene.active.length?'播放':'添加声音'}</span></button>
            <button className={'circle-button'+(recommending?' is-thinking':'')} aria-label="换一组：按我的偏好推荐" aria-busy={recommending} disabled={recommending} onClick={()=>void recommend()}><Icon name="shuffle" size={20}/></button>
            <button className="circle-button" aria-label="自定义声音组合" aria-haspopup="dialog" onClick={()=>open('library')}><Icon name="plus" size={20}/></button>
          </div>
        </section>
      </main>
    </div>
    <Sheet open={panel!==null} title={title} onClose={dismiss}>
      {panel==='interests'&&<div className="interests-sheet">
        <p className="sheet-sub">选几样喜欢的，推荐会从这里开始。之后随时可以在“声音偏好”里改。</p>
        <div className="interest-grid" role="group" aria-label="兴趣">{interests.map(([key,label])=><button key={key} className={'interest'+(picked.includes(key)?' on':'')} aria-pressed={picked.includes(key)} onClick={()=>setPicked(picked.includes(key)?picked.filter(x=>x!==key):[...picked,key])}><i aria-hidden="true"/>{label}</button>)}</div>
        <div className="sheet-footer sticky"><button className="btn ghost sm" onClick={()=>finishInterests(false)}>跳过</button><button className="btn mint sm grow" disabled={!picked.length} onClick={()=>finishInterests(true)}>{picked.length?`选好了 · ${picked.length} 项`:'至少选一项'}</button></div>
      </div>}
      {panel==='rating'&&ratingFor&&<div className="rating-sheet">
        <p className="rating-question">昨晚听的「{ratingTitles}」，感觉怎么样？</p>
        <div className="rate-row">{ratings.map(([key,label],index)=><button key={key} className="rate" onClick={()=>answer(key)}><span className="orb md" style={{'--rgb':['167 229 211','168 200 232','200 184 224'][index]} as React.CSSProperties} aria-hidden="true"/>{label}</button>)}</div>
        <p className="sheet-sub center">只用来调整之后的推荐，不会打扰你收听。</p>
        <button className="btn ghost sm full" onClick={()=>answer(null)}>跳过</button>
      </div>}
      {panel==='menu'&&<div className="menu-sheet">
        <button className="account-row" onClick={()=>open('account')}><span className="orb lg" aria-hidden="true"/><span className="account-text"><b>{accountState.user?accountState.user.username:'登录与同步'}</b><small>{accountState.user?quotaText+(accountState.syncing?' · 同步中':''):'换手机也能接着听；不登录也能正常使用'}</small></span><Icon name="chevron" size={16}/></button>
        <div className="list"><Row label="声音偏好" icon="sparkle" onClick={()=>open('preferences')}/><Row label="收藏与组合" icon="heart" note={combos.length?combos.length+' 个组合':undefined} onClick={()=>open('saved')}/><Row label="睡眠定时" icon="clock" note={Math.round(audio.durationMs/60000)+' 分钟'} onClick={()=>open('timer')}/></div>
        <div className="list"><Row label="使用反馈" icon="message" onClick={()=>{setFeedbackKind(undefined);open('feedback');}}/><Row label="内测说明" icon="moon" onClick={()=>open('notice')}/>{canUpdate&&<Row label="检查更新" icon="sparkle" note={update&&<span className="tag mint">有新版本</span>} onClick={()=>open('update')}/>}</div>
        <p className="menu-version">版本 {import.meta.env.VITE_APP_VERSION}</p>
      </div>}
      {panel==='detail'&&selected&&detailContent&&<div className="detail-sheet">
        <div className="detail-head"><span className="orb md" style={tint(detailContent)} aria-hidden="true"/><p className="sheet-sub">{kindName[detailContent.kind]??''} · {detailContent.subtitle}</p></div>
        <label className="slider-field"><span className="slider-label"><span>今晚音量</span><em>{selected.volume}</em></span><input aria-label={detailContent.title+'音量'} type="range" min="0" max="100" value={selected.volume} style={fill(selected.volume)} onChange={event=>setVolume(selected.id,Number(event.target.value))}/></label>
        <label className="slider-field"><span className="slider-label"><span>以后更常听到它</span><em className="mint">{prefLabel(weight(detailContent))}</em></span><input aria-label={detailContent.title+'推荐偏好'} aria-valuetext={prefLabel(weight(detailContent))} type="range" min="0" max="100" value={weight(detailContent)} style={fill(weight(detailContent))} onChange={event=>setPreference(categoryKey(detailContent),Number(event.target.value))}/></label>
        <div className="sheet-footer"><button className={'btn ghost sm'+(favorites.includes(detailContent.id)?' on':'')} aria-label={(favorites.includes(detailContent.id)?'取消收藏':'收藏')+detailContent.title} aria-pressed={favorites.includes(detailContent.id)} onClick={()=>favorite(detailContent.id)}><Icon name="heart" size={16}/><span aria-hidden="true">{favorites.includes(detailContent.id)?'已收藏':'收藏'}</span></button><button className="btn ghost sm" aria-label={'移出'+detailContent.title} onClick={()=>{toggle(detailContent.id);close();}}>移出</button><button className="btn mint sm grow" onClick={close}>完成</button></div>
        {/BY/.test(detailContent.licenseName??'')&&<p className="credit-line">{detailContent.source?.split(/ Modified for| Source:/)[0]} · {detailContent.licenseName}（音量已调整）</p>}
      </div>}
      {panel==='library'&&<div className="library-sheet">
        <div className="chip-row" role="group" aria-label="声音分类">{filters.map(([key,label])=><button key={key} className={'chip'+(filter===key?' on':'')} aria-label={label} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
        <p className="library-count">正在播放 {scene.active.length} 种 · 最多 {MAX_LAYERS} 种</p>
        {filter==='mixes'?<div className="recipe-list" role="group" aria-label="组合配方">{recipes.filter(r=>'layers' in r).map(r=><button key={r.id} className="combo-row" aria-label={'播放组合'+r.name} onClick={()=>useLayers(recipeLayers(r))}>{dots(recipeLayers(r))}<span className="combo-text"><b>{r.name}</b><small>{r.description}</small></span><Icon name="play" size={16}/></button>)}</div>
        :<div className="sound-grid">{catalog.filter(c=>(filter==='all'||c.kind===filter)&&!!c.approval).map(c=>{const enabled=scene.active.some(x=>x.id===c.id);return <button className={'sound-tile library-item'+(enabled?' on':'')} key={c.id} data-sound={c.id} aria-label={c.title+'，'+(enabled?'移出':'加入')+'声景'} aria-pressed={enabled} style={tint(c)} onClick={()=>toggle(c.id)}><span className="orb md" aria-hidden="true">{enabled&&<span className="tick"><Icon name="check" size={12}/></span>}</span><span className="tile-title" aria-hidden="true">{c.title}</span><span className="tile-kind" aria-hidden="true">{kindName[c.kind]}{c.loop?'':' · AI配音 · '+Math.round(c.durationMs/60000)+'分钟'}</span></button>;})}
          {manuscripts.filter(item=>(filter==='all'||item.kind===filter)&&!catalog.some(c=>c.id===item.id)).map(item=><button className="sound-tile manuscript-entry" key={item.id} aria-label={'阅读'+item.title} style={{'--rgb':'196 186 232'} as React.CSSProperties} onClick={()=>{setReadingId(item.id);open('reading');}}><span className="orb md" aria-hidden="true"><span className="glyph"><Icon name="pages" size={16}/></span></span><span className="tile-title" aria-hidden="true">{item.title}</span><span className="tile-kind" aria-hidden="true">文稿</span></button>)}</div>}
        <div className="sheet-footer sticky"><button className="btn ghost sm" aria-label="清空当前所有声音" disabled={!scene.active.length} onClick={()=>void apply([])}><Icon name="trash" size={16}/><span aria-hidden="true">清空</span></button><button className={'btn ghost sm'+(recommending?' is-thinking':'')} aria-label="按我的偏好组合" aria-busy={recommending} disabled={recommending} onClick={()=>void recommend()}><Icon name="sparkle" size={16}/><span aria-hidden="true">{recommending?'正在推荐…':'按偏好推荐'}</span></button><button className="btn mint sm grow" aria-label="完成组合" onClick={close}>完成</button></div>
      </div>}
      {panel==='preferences'&&<div className="pref-sheet">
        <div className="between-row"><p className="sheet-sub">告诉眠屿以后想多听什么。不会改变今晚的音量。</p><button className="text-link" onClick={()=>{setPicked(interests.map(([key])=>key).filter(key=>(weights[key]??0)>=70));open('interests');}}>重选兴趣</button></div>
        <div className="list pad">{categories.map(c=><label className="pref-row" key={categoryKey(c)}><span className="slider-label"><span className="pref-name"><i className="dot" style={tint(c)} aria-hidden="true"/>{visual(c).label}</span><em className="mint">{prefLabel(weight(c))}</em></span><input type="range" min="0" max="100" value={weight(c)} style={fill(weight(c))} aria-label={c.title+'推荐偏好'} aria-valuetext={prefLabel(weight(c))} onChange={event=>setPreference(categoryKey(c),Number(event.target.value))}/></label>)}</div>
        <p className="sheet-sub">故事、知识和访谈：调到“很喜欢”或更高，才会出现在推荐里。</p>
        <div className="list pad">{topics.map(([key,label,c])=><label className="pref-row" key={key}><span className="slider-label"><span className="pref-name"><i className="dot" style={tint(c)} aria-hidden="true"/>{label}</span><em className="mint">{prefLabel(weights[key]??50)}</em></span><input type="range" min="0" max="100" value={weights[key]??50} style={fill(weights[key]??50)} aria-label={label+'推荐偏好'} aria-valuetext={prefLabel(weights[key]??50)} onChange={event=>setPreference(key,Number(event.target.value))}/></label>)}</div>
        <div className="sheet-footer sticky"><button className="btn mint sm grow" disabled={recommending} onClick={()=>{void recommend();close();}}><Icon name="sparkle" size={16}/>按我的偏好组合</button></div>
      </div>}
      {panel==='account'&&<AccountPane account={account} state={accountState} feedback={()=>{setFeedbackKind('quota');open('feedback');}} admin={()=>open('admin')}/>}
      {panel==='feedback'&&<FeedbackPane account={account} state={accountState} initialKind={feedbackKind} login={()=>open('account')}/>}
      {panel==='admin'&&accountState.user?.role==='admin'&&<AdminPane/>}
      {panel==='vip'&&<div className="vip-sheet"><span className="orb lg" aria-hidden="true"/><p className="vip-price"><strong>¥19</strong> / 月</p><div className="vip-table" role="table" aria-label="会员与免费用户的区别"><div className="vip-row vip-head" role="row"><span role="columnheader">功能</span><span role="columnheader">免费</span><span role="columnheader">会员</span></div>{vipRows.map(([feature,free,member])=><div className="vip-row" role="row" key={feature}><span role="cell">{feature}</span><span role="cell">{free}</span><span role="cell" className="vip-member">{member}</span></div>)}</div><button className="btn mint full" onClick={()=>setToast('支付暂未开通，正式上线后在这里开通')}>开通会员 · ¥19/月</button><p className="vip-note">内测期间权益以正式上线为准，可随时取消续费。</p></div>}
      {panel==='update'&&<UpdatePane found={update} onFound={setUpdate}/>}
      {panel==='notice'&&<div className="notice-sheet">
        <p>这是邀请制内测。账号、同步、反馈和人声内容由眠屿的服务器提供，服务器维护时这些功能会暂停；自然声、噪音、ASMR 和已经下载过的人声仍能播放。</p>
        <p>自然声、噪音和 ASMR 已经装在 App 里，不用流量。故事、知识和访谈第一次播放时会边下载边播放，用一些流量；下载完后不再用流量，断网也能听。</p>
        <p>登录后会保存用户名和加密后的密码，以及收藏、组合和声音偏好。提交反馈或早晨评价时，还会保存反馈内容，以及当晚听过的声音、时长和今晚状态。</p>
        <p>推荐在你的手机上完成，依据是你选的兴趣、偏好、今晚状态和听过的内容。这一版不使用 AI 服务，也不会为了推荐把这些信息发出去。</p>
        <p>想注销账号、删除数据，在“使用反馈”里告诉我们，会人工处理。</p>
      </div>}
      {panel==='timer'&&<div className="timer-sheet">
        <p className="timer-big">{audio.status==='ended'?'0:00':clock(audio.remainingMs||audio.durationMs)}</p>
        <p className="timer-sub">{audio.status==='ended'?'定时已结束，点播放重新开始':timed?'之后渐弱，归于平静':'播放时开始计时'}</p>
        <TimerWave progress={audio.durationMs?1-(audio.status==='ended'?0:audio.remainingMs||audio.durationMs)/audio.durationMs:0}/>
        <div className="timer-options">{([15,30,60] as const).map(value=><button className={audio.durationMs===value*60000?'on':''} key={value} aria-label={value+'分钟'} aria-pressed={audio.durationMs===value*60000} onClick={()=>void run(async()=>{await engine.setTimer(value);close();})}><b>{value}</b><small>分钟</small></button>)}</div>
      </div>}
      {panel==='saved'&&<div className="saved-sheet">
        <div className="segmented" role="group"><button className={savedTab==='combos'?'on':''} aria-label="已存组合" aria-pressed={savedTab==='combos'} onClick={()=>setSavedTab('combos')}>我的组合</button><button className={savedTab==='sounds'?'on':''} aria-label="收藏声音" aria-pressed={savedTab==='sounds'} onClick={()=>setSavedTab('sounds')}>收藏声音</button></div>
        <button className="btn mint sm full" aria-label="保存当前组合" disabled={!scene.active.length} onClick={saveCombo}><Icon name="bookmark" size={16}/><span aria-hidden="true">保存当前组合</span></button>
        {savedTab==='combos'?(combos.length?combos.map(combo=><div className="combo-row" key={combo.id}>{dots(combo.layers)}<button className="combo-text" aria-label={'播放组合'+combo.name} onClick={()=>useLayers(combo.layers)}><b>{combo.name}</b><small>{combo.layers.flatMap(l=>catalog.filter(c=>c.id===l.contentId)).map(c=>c.title).join(' · ')}</small></button><span className="row-actions"><button className="circle-button xs" aria-label={'重命名'+combo.name} onClick={()=>{setEditId(combo.id);setEditName(combo.name);open('rename');}}><Icon name="edit" size={15}/></button><button className="circle-button xs" aria-label={'删除组合'+combo.name} onClick={()=>{setEditId(combo.id);open('delete');}}><Icon name="trash" size={15}/></button></span></div>):<p className="empty-note">还没有组合。调好声音后点“保存当前组合”。</p>)
        :(favorites.length?catalog.filter(c=>favorites.includes(c.id)).map(c=><div className="combo-row" key={c.id}><span className="orb sm" style={tint(c)} aria-hidden="true"/><button className="combo-text" aria-label={'播放收藏'+c.title} onClick={()=>useLayers([{contentId:c.id,gain:.6,loop:c.loop}])}><b>{c.title}</b><small>{kindName[c.kind]} · {c.subtitle}</small></button><button className="circle-button xs on" aria-label={'取消收藏'+c.title} aria-pressed="true" onClick={()=>favorite(c.id)}><Icon name="heart" size={15}/></button></div>):<p className="empty-note">还没有收藏。轻点任意气泡，在声音设置里点“收藏”。</p>)}
      </div>}
      {panel==='rename'&&<form className="tool-form" onSubmit={event=>{event.preventDefault();void run(async()=>{const name=editName.trim();if(!name)return;const next=combos.map(c=>c.id===editId?{...c,name}:c);setCombos(next);await account.persist('combos',next);open('saved');});}}><input className="name-input" aria-label="组合名称" maxLength={30} value={editName} onChange={event=>setEditName(event.target.value)}/><div className="sheet-footer"><button className="btn ghost sm" type="button" onClick={()=>open('saved')}>取消</button><button className="btn mint sm grow" aria-label="保存名称" type="submit">保存</button></div></form>}
      {panel==='delete'&&<div><p className="sheet-sub">删除后无法恢复：{combos.find(c=>c.id===editId)?.name}</p><div className="sheet-footer"><button className="btn ghost sm grow" aria-label="取消删除" onClick={()=>open('saved')}>取消</button><button className="btn coral sm grow" aria-label="确认删除" onClick={()=>void run(async()=>{const next=combos.filter(c=>c.id!==editId);setCombos(next);await account.persist('combos',next);open('saved');})}>删除</button></div></div>}
      {panel==='reading'&&<ReadingPane id={readingId}/>}
    </Sheet>
    {toast&&<div className={'toast'+(/失败|最多|无法|未能|不可用|暂未/.test(toast)?' warn':'')} role="status"><Icon name={/失败|最多|无法|未能|不可用|暂未/.test(toast)?'alert':'check'} size={18}/><span>{toast}</span></div>}
  </>;
}
