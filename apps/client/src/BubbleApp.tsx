import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {AudioEngine,Content,Layer,PlaybackSnapshot} from '@sleep/contracts';
import {catalog,recipes,recipeLayers} from './data/catalog';
import {categoryKey,clamp,decodeWeights,defaults,fitMix,isSpoken,validateScene,visual,type BubbleItem,type BubbleScene,type Point} from './data/bubble-design';
import {voiceChoices,bedChoices,isOn,toggleChoice,type Choice} from './data/preferences';
import {getLocal,setLocal} from './storage/local';
import {AccountController,type AccountState,type SavedCombo} from './services/account';
import {BubbleStage} from './components/BubbleStage';
import {Sheet} from './components/Sheet';
import {AccountPane,FeedbackPane,AdminPane} from './components/AccountTools';
import {UpdatePane} from './components/UpdatePane';
import {Icon,Sparks} from './components/Visuals';
import {MAX_LAYERS} from '@sleep/playback';
import {recommend as pick,moods,soundNames,type Heard,type Mood} from './services/recommendations';
import {loadMood,saveMood} from './services/night';
import {canUpdate,findUpdate,type FoundUpdate} from './services/update';
import {ChatPane} from './components/ChatPane';
import {Tutorial} from './components/Tutorial';

// Minimal by design: the main screen is a greeting, a title and the bubbles of what is playing. Everything else sits behind a quiet menu.
// Opening the app plays the last mix; nothing on screen asks for attention.
const account=new AccountController(),sceneKey='bubble-scene:v12',heardKey='heard:v1',timerKey='timer-minutes:v1',tutorialKey='tutorial-seen:v1';
type Panel='menu'|'library'|'timer'|'taste'|'saved'|'account'|'feedback'|'admin'|'notice'|'update'|'chat'|null;
const titles:Record<Exclude<Panel,null>,string>={menu:'菜单',library:'声音库',timer:'睡眠定时',taste:'声音偏好',saved:'收藏与组合',account:'登录与同步',feedback:'使用反馈',admin:'处理反馈',notice:'服务说明',update:'软件更新',chat:'夜聊'};
const kindName:Record<string,string>={nature:'自然',noise:'噪音',asmr:'ASMR',knowledge:'知识',fiction:'故事',interview:'访谈'};
const filters:[string,string][]=[['nature','自然'],['noise','噪音'],['asmr','ASMR'],['fiction','故事'],['knowledge','知识'],['mixes','组合']];
const layersOf=(active:BubbleItem[],paused:string[]=[])=>active.map(item=>({contentId:item.id,gain:item.volume/100,loop:catalog.find(c=>c.id===item.id)!.loop,paused:paused.includes(item.id)}));
const tint=(c:Content)=>({'--rgb':visual(c).rgb} as React.CSSProperties);
type Corner='keep'|'drop'|null;
// The two corners a dragged bubble can be dropped into. The hit area is a little larger than the drawn quarter circle.
const cornerAt=(x:number,y:number):Corner=>{const r=Math.min(150,innerWidth*.4);return Math.hypot(x,innerHeight-y)<r?'keep':Math.hypot(innerWidth-x,innerHeight-y)<r?'drop':null;};
// Holding the background offers a few looping sounds that are not playing yet: the categories you like first, one per category and
// different kinds before a second of the same kind,
// packaged ones before those that have to be downloaded, with a little shuffle so the same four do not always come up.
const PICK=4,PICK_RADIUS=84;
const pickable=(active:BubbleItem[],weights:Record<string,number>)=>{const playing=catalog.filter(c=>active.some(item=>item.id===c.id)),out:Content[]=[];
  const ranked=catalog.filter(c=>c.loop&&!!c.approval&&!c.manualOnly&&!playing.some(p=>categoryKey(p)===categoryKey(c))).map(c=>({c,score:(weights[categoryKey(c)]??50)+(c.packaged===false?-6:0)+Math.random()*12})).sort((a,b)=>b.score-a.score);
  for(const strict of [true,false])for(const {c} of ranked)if(out.length<PICK&&!out.includes(c)&&!out.some(o=>categoryKey(o)===categoryKey(c)||(strict&&o.kind===c.kind)))out.push(c);return out;};
const shortName=(c:Content)=>{const label=visual(c).label;return label===c.title?soundNames[c.category??'']??label:label;};
const fill=(value:number,min=0,max=100)=>({'--p':(value-min)/(max-min)*100+'%'} as React.CSSProperties);
const clock=(ms:number)=>{const s=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s%60).padStart(2,'0');};
const minutesText=(m:number)=>m<60?m+' 分钟':m%60?Math.floor(m/60)+' 小时 '+m%60+' 分':m/60+' 小时';
const greeting=()=>{const h=new Date().getHours();return h<5?'夜深了':h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好';};
const warning=/失败|最多|无法|未能|不可用|中断|下载不了|暂未/;
function Choices({items,weights,flip}:{items:Choice[];weights:Record<string,number>;flip:(key:string)=>void}){return <div className="choice-row">{items.map(item=>{const on=isOn(weights,item.key);return <button key={item.key} className={'choice'+(on?' on':'')} aria-pressed={on} onClick={()=>flip(item.key)}>{item.label}</button>;})}</div>;}
function Row({label,note,onClick}:{label:string;note?:React.ReactNode;onClick:()=>void}){return <button className="menu-row" onClick={onClick}><span>{label}</span>{note!==undefined&&<span className="menu-note">{note}</span>}</button>;}

export default function BubbleApp({engine}:{engine:AudioEngine}){
  const [scene,setScene]=useState<BubbleScene>(structuredClone(defaults)),sceneRef=useRef(scene),sequence=useRef(0),ready=useRef(false),needsUnlock=useRef(true);
  const idle:PlaybackSnapshot={status:'idle',revision:0,layers:[],remainingMs:0,durationMs:1800000,previewing:false,error:null};
  const [audio,setAudio]=useState(idle),audioRef=useRef(idle),[panel,setPanel]=useState<Panel>(null);
  // A tapped bubble is paused, not removed; a dragged one may be dropped into a corner; holding the background offers sounds to add.
  const [stopped,setStopped]=useState<string[]>([]),stoppedRef=useRef<string[]>([]),[dragging,setDragging]=useState<{id:string;corner:Corner}|null>(null),[leaving,setLeaving]=useState<string|null>(null),[hold,setHold]=useState<{x:number;y:number}|null>(null);
  const [picker,setPicker]=useState<{x:number;y:number;options:Content[]}|null>(null);
  const press=useRef<{x:number;y:number;pointers:number;long:boolean;locked:boolean;timer:number}|null>(null);
  const stage=useRef<HTMLElement>(null),[size,setSize]=useState({width:390,height:500});
  const [tokens,setTokens]=useState<string[]>([]),tokensRef=useRef<string[]>([]),preferenceDirty=useRef(false),[favorites,setFavorites]=useState<string[]>([]),[combos,setCombos]=useState<SavedCombo[]>([]);
  const [accountState,setAccountState]=useState<AccountState>({user:null,quota:null,syncing:false,error:null});
  const [toast,setToast]=useState(''),[filter,setFilter]=useState('nature'),[update,setUpdate]=useState<FoundUpdate|null>(null);
  const [tutorial,setTutorial]=useState(false);
  const closeTutorial=()=>{setTutorial(false);void setLocal(tutorialKey,true).catch(()=>{});};
  const [mood,setMood]=useState<Mood|null>(null),moodRef=useRef<Mood|null>(null);
  const [minutes,setMinutes]=useState(30),[draftMinutes,setDraftMinutes]=useState(30),recent=useRef<string[]>([]),heard=useRef<Heard>({}),lastTick=useRef(0);
  const notify=(error:unknown)=>setToast(error instanceof Error?error.message:String(error));
  const run=async(fn:()=>Promise<unknown>)=>{try{await fn();}catch(error){notify(error);}};
  const commitScene=(next:BubbleScene)=>{sceneRef.current=next;setScene(next);const kept=stoppedRef.current.filter(id=>next.active.some(item=>item.id===id));if(kept.length!==stoppedRef.current.length){stoppedRef.current=kept;setStopped(kept);}};
  // The menu is the second level; pages opened from it are the third. Leaving a page, or finishing what it is for, returns to the menu.
  const parentOf:Partial<Record<Exclude<Panel,null>,Panel>>={library:'menu',timer:'menu',taste:'menu',saved:'menu',account:'menu',feedback:'menu',notice:'menu',update:'menu',chat:'menu',admin:'account'};
  const close=()=>setPanel(null),open=(next:Exclude<Panel,null>)=>setPanel(next),up=()=>setPanel(current=>current?parentOf[current]??null:null);
  const playing=audio.status==='playing'||audio.status==='loading';
  // Changing the mix while paused only changes the mix; `play` is for an explicit request to hear it.
  const apply=async(requested:BubbleItem[],play=false,failed:(error:unknown)=>void=notify)=>{const active=fitMix(requested),version=++sequence.current,before=sceneRef.current,stayPaused=!play&&audioRef.current.status==='paused'&&!needsUnlock.current;commitScene({version:1,active});try{await engine.switchTo(layersOf(active,stoppedRef.current),'manual');if(version!==sequence.current)return false;if(active.length&&!stayPaused)await engine.resume();needsUnlock.current=false;return true;}catch(error){if(version===sequence.current){commitScene(before);failed(error);}return false;}};
  const setVolume=(id:string,value:number)=>{const volume=Math.round(clamp(value,0,100));commitScene({...sceneRef.current,active:sceneRef.current.active.map(item=>item.id===id?{...item,volume}:item)});void run(()=>engine.setGain(id,volume/100));};
  const setPosition=(id:string,position:Point)=>commitScene({...sceneRef.current,active:sceneRef.current.active.map(item=>item.id===id?{...item,position}:item)});
  // Only one voice can be followed at a time, so picking another spoken item takes the place of the current one.
  const toggle=(id:string)=>{const active=sceneRef.current.active,spoken=isSpoken(id);if(active.some(item=>item.id===id)){void apply(active.filter(item=>item.id!==id));return;}const replaced=spoken?active.find(item=>isSpoken(item.id)):undefined;if(!replaced&&active.length>=MAX_LAYERS){notify('最多同时播放'+MAX_LAYERS+'种声音，先移出一种');return;}void apply([...active.filter(item=>item!==replaced),{id,volume:spoken?85:45,position:null}]);};
  // Chosen on this device from the six tastes and listening history; nothing is sent anywhere.
  const shuffle=async()=>{const result=pick(catalog,{weights:decodeWeights(tokensRef.current),favorites,current:layersOf(sceneRef.current.active),recentIds:recent.current,mood:moodRef.current,heard:heard.current,timerMinutes:minutes});
    if(!result.layers.length){setToast('暂时没有可推荐的声音');return;}
    recent.current=[...new Set([...result.layers.map(l=>l.contentId),...recent.current])].slice(0,12);
    const items=result.layers.map(layer=>({id:layer.contentId,volume:Math.round(layer.gain*100),position:null}));let unavailable=false;
    if(!await apply(items,true,result.voiceId?()=>{unavailable=true;}:notify)&&unavailable&&await apply(items.filter(item=>item.id!==result.voiceId),true))setToast('人声暂时下载不了，先放环境声');};
  // A tap pauses just this sound (a story keeps its place) and a second tap carries on from there.
  const quiet=(item:BubbleItem)=>{const on=!stoppedRef.current.includes(item.id);stoppedRef.current=on?[...stoppedRef.current,item.id]:stoppedRef.current.filter(x=>x!==item.id);setStopped(stoppedRef.current);void run(()=>engine.setPaused(item.id,on));};
  const label=(id:string)=>{const c=catalog.find(x=>x.id===id);return c?visual(c).label:'';};
  const removeBubble=(id:string)=>{setLeaving(id);setTimeout(()=>{setLeaving(null);void apply(sceneRef.current.active.filter(item=>item.id!==id));},260);};
  const dropBubble=(item:BubbleItem,x:number,y:number,start:Point)=>{const corner=x<0?null:cornerAt(x,y);setDragging(null);
    if(corner==='keep'){setPosition(item.id,start);if(!favorites.includes(item.id))favorite(item.id);setToast('已收藏'+label(item.id));}
    else if(corner==='drop'){removeBubble(item.id);setToast('已移出'+label(item.id));}};
  // Holding the background shows the picker around the finger; full mixes and an exhausted catalog say so instead.
  const openPicker=(x:number,y:number)=>{if(sceneRef.current.active.length>=MAX_LAYERS){setToast('最多同时播放'+MAX_LAYERS+'种声音，先移出一种');return;}const options=pickable(sceneRef.current.active,decodeWeights(tokensRef.current));if(!options.length){open('library');return;}
    const m=PICK_RADIUS+44;navigator.vibrate?.(10);setPicker({x:clamp(x,m,Math.max(m,innerWidth-m)),y:clamp(y,m,Math.max(m,innerHeight-m)),options});};
  // The new bubble appears where the finger was held.
  const addPicked=(c:Content)=>{const p=picker;setPicker(null);if(!p)return;const rect=stage.current?.getBoundingClientRect(),position=rect&&rect.width&&rect.height?{x:clamp((p.x-rect.left)/rect.width,.08,.92),y:clamp((p.y-rect.top)/rect.height,.08,.92)}:null;
    if(sceneRef.current.active.length>=MAX_LAYERS){notify('最多同时播放'+MAX_LAYERS+'种声音，先移出一种');return;}void apply([...sceneRef.current.active,{id:c.id,volume:45,position}]);};
  // Background: a still tap plays or pauses, a hold offers sounds to add. A second finger (a pinch) or a slide cancels both.
  const pressDown=(event:React.PointerEvent)=>{if((event.target as Element).closest('.bubble,button,a,input'))return;const p=press.current;if(p){p.pointers++;clearTimeout(p.timer);setHold(null);return;}
    const x=event.clientX,y=event.clientY;press.current={x,y,pointers:1,long:false,locked:needsUnlock.current,timer:window.setTimeout(()=>{const q=press.current;if(!q||q.pointers>1)return;press.current=null;setHold(null);openPicker(x,y);},550)};setHold({x,y});};
  const pressMove=(event:React.PointerEvent)=>{const p=press.current;if(p&&!p.long&&Math.hypot(event.clientX-p.x,event.clientY-p.y)>10){clearTimeout(p.timer);p.pointers=99;setHold(null);}};
  const pressUp=()=>{const p=press.current;if(!p)return;press.current=null;clearTimeout(p.timer);setHold(null);if(!p.long&&p.pointers===1&&!p.locked)togglePlay();};
  const favorite=(id:string)=>{const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];setFavorites(next);void run(()=>account.persist('favorites',next));};
  const saveCombo=()=>{if(!scene.active.length)return;const name=scene.active.map(item=>visual(catalog.find(c=>c.id===item.id)!).label).join(' · ');const next=[...combos,{id:crypto.randomUUID(),name,layers:layersOf(scene.active)}];setCombos(next);void run(()=>account.persist('combos',next));setToast('已保存');};
  const useLayers=(layers:Layer[])=>{void apply(layers.map(l=>({id:l.contentId,volume:Math.round(l.gain*100),position:null})),true);up();};
  const togglePlay=()=>void run(async()=>{if(playing){sequence.current++;needsUnlock.current=false;await engine.pause();return;}if(!sceneRef.current.active.length){open('library');return;}await apply(sceneRef.current.active,true);});
  const flip=(key:string)=>{const next=toggleChoice(tokensRef.current,decodeWeights(tokensRef.current),key);preferenceDirty.current=true;tokensRef.current=next;setTokens(next);};
  // Tonight's state lasts for the night; tapping it again clears it.
  const chooseMood=(next:Mood)=>{const value=moodRef.current===next?null:next;moodRef.current=value;setMood(value);void saveMood(value).catch(()=>{});};
  const startTimer=(value:number)=>void run(async()=>{await engine.setTimer(value);setMinutes(value);await setLocal(timerKey,value).catch(()=>{});up();});
  const play=async()=>{await engine.switchTo(layersOf(sceneRef.current.active,stoppedRef.current),'manual');await engine.resume();needsUnlock.current=false;};
  // Remembers which recordings were heard, so 换一组 brings something new.
  const track=(value:PlaybackSnapshot)=>{const now=Date.now();if(value.status!=='playing'){if(lastTick.current){lastTick.current=0;void setLocal(heardKey,heard.current).catch(()=>{});}return;}const elapsed=lastTick.current?Math.min(5000,now-lastTick.current):0;lastTick.current=now;
    for(const layer of value.layers)if(!layer.loop&&elapsed){const item=catalog.find(c=>c.id===layer.contentId);if(item)heard.current[item.id]={at:now,ms:Math.min(item.durationMs,(heard.current[item.id]?.ms??0)+elapsed)};}};
  useLayoutEffect(()=>{const element=stage.current;if(!element)return;const resize=()=>setSize({width:element.clientWidth,height:element.clientHeight});resize();const observer=new ResizeObserver(resize);observer.observe(element);return()=>observer.disconnect();},[]);
  useEffect(()=>{document.body.classList.add('deep-sea');let mounted=true,lastError:string|null=null;
    const unsubscribe=engine.subscribe(value=>{audioRef.current=value;setAudio(value);track(value);if(value.status==='playing')needsUnlock.current=false;if(value.error&&value.error!==lastError)setToast(value.error);lastError=value.error;});
    const accountOff=account.subscribe(setAccountState),dataOff=account.onData(data=>{setFavorites(data.favorites.filter(id=>catalog.some(c=>c.id===id)));setCombos(data.combos);if(!preferenceDirty.current){tokensRef.current=data.preferences;setTokens(data.preferences);}});
    // An empty saved mix falls back to the default one, so opening the app always plays something.
    void Promise.all([getLocal<unknown>(sceneKey,null),getLocal<string[]>('anonymous/favorites',[]),getLocal<SavedCombo[]>('anonymous/combos',[]),getLocal<string[]>('anonymous/preferences',[]),getLocal<Heard>(heardKey,{}),getLocal<number>(timerKey,30),loadMood()]).catch(()=>[null,[],[],[],{},30,null] as [unknown,string[],SavedCombo[],string[],Heard,number,Mood|null]).then(async([saved,f,c,p,h,m,tonight])=>{if(!mounted)return;moodRef.current=tonight;setMood(tonight);
      heard.current=h;const restored=validateScene(saved);commitScene(restored.active.length?restored:structuredClone(defaults));setFavorites(f.filter(id=>catalog.some(x=>x.id===id)));setCombos(c);tokensRef.current=p;setTokens(p);ready.current=true;
      void account.restore().catch(()=>{});void findUpdate().then(found=>{if(!mounted)return;setUpdate(found);if(found?.level==='required')open('update');}).catch(()=>{});
      // First launch explains the gestures once.
      void getLocal<boolean>(tutorialKey,false).then(seen=>{if(mounted&&!seen)setTutorial(true);}).catch(()=>{});
      const length=Number.isInteger(m)&&m>=5&&m<=240?m:30;setMinutes(length);if(length!==30)await engine.setTimer(length).catch(()=>{});
      const current=++sequence.current;await engine.switchTo(layersOf(sceneRef.current.active,stoppedRef.current),'manual');if(current===sequence.current){await engine.resume();needsUnlock.current=false;}}).catch(()=>{ready.current=true;});
    // A browser may refuse sound until the first touch; that touch starts it. Coming back after the sleep timer ended starts a new night.
    const unlock=()=>{if(ready.current&&needsUnlock.current&&sceneRef.current.active.length)void play().catch(()=>{});};
    const visible=()=>{if(document.visibilityState==='hidden')void setLocal(heardKey,heard.current).catch(()=>{});else if(ready.current&&audioRef.current.status==='ended')void play().catch(notify);};
    document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);document.addEventListener('visibilitychange',visible);
    return()=>{mounted=false;unsubscribe();accountOff();dataOff();document.body.classList.remove('deep-sea');document.removeEventListener('pointerdown',unlock);document.removeEventListener('keydown',unlock);document.removeEventListener('visibilitychange',visible);};
  },[engine]);
  // Android's back key asks here first: an open sheet closes; otherwise the app goes to the background (see MainActivity).
  useEffect(()=>{const back=()=>{if(tutorial){closeTutorial();return true;}if(picker){setPicker(null);return true;}if(!panel)return false;up();return true;};(window as any).__sleepBack=back;return()=>{if((window as any).__sleepBack===back)delete (window as any).__sleepBack;};},[panel,tutorial,picker]);
  useEffect(()=>{if(!picker)return;const key=(event:KeyboardEvent)=>{if(event.key==='Escape')setPicker(null);};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[picker]);
  useEffect(()=>{if(!ready.current)return;const timer=setTimeout(()=>{void setLocal(sceneKey,scene).catch(()=>{});},180);return()=>clearTimeout(timer);},[scene]);
  useEffect(()=>{if(!ready.current||!preferenceDirty.current)return;const timer=setTimeout(()=>{preferenceDirty.current=false;void run(()=>account.persist('preferences',tokens));},300);return()=>clearTimeout(timer);},[tokens]);
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>setToast(''),Math.min(6000,1600+toast.length*110));return()=>clearTimeout(timer);},[toast]);
    const weights=decodeWeights(tokens),timed=audio.remainingMs>0&&audio.status!=='ended'&&audio.status!=='idle';
  const title=panel?titles[panel]:'';
  return <>
    <Sparks/>
    <div className={'app-shell quiet'+(dragging?' is-dragging':'')+(audio.status==='paused'?' is-paused':'')} onPointerDown={pressDown} onPointerMove={pressMove} onPointerUp={pressUp} onPointerCancel={pressUp}>
      <header className="app-header">
        <div className="brand"><span className="brand-orb" aria-hidden="true"/><span>眠屿</span><span className="greeting">· {greeting()}</span></div>
        <button className="quiet-menu" aria-label={update?'菜单，有新版本':'菜单'} onClick={()=>open('menu')}><Icon name="more" size={20}/>{update&&<i className="update-dot" aria-hidden="true"/>}</button>
      </header>
      <main>
        <h1 className="hero-title">沉下去，慢慢地。</h1>
        <section id="soundscape" className="soundscape" ref={stage} aria-label="声音空间：轻点背景播放或暂停，长按背景添加声音；轻点气泡暂停这一种，拖到左下角收藏、右下角移出，双指捏合调音量">
          <BubbleStage items={scene.active} width={size.width} height={size.height} volume={setVolume} position={setPosition} stopped={stopped} sinking={dragging?.corner?dragging.id:null} leaving={leaving}
            tap={quiet} drag={(item,x,y)=>setDragging({id:item.id,corner:cornerAt(x,y)})} drop={dropBubble} remove={item=>removeBubble(item.id)}/>
        </section>
        <p className="quiet-status" role="status">{audio.status==='loading'?'正在准备声音'+(audio.progress?` ${audio.progress}%`:'…'):audio.status==='paused'?'已暂停':audio.status==='ended'?'定时结束了':''}</p>
        <button className="quiet-shuffle" aria-label="换一组" onClick={()=>void shuffle()}><Icon name="shuffle" size={22}/></button>
      </main>
    </div>
    <div className={'corner keep'+(dragging?' show':'')+(dragging?.corner==='keep'?' hot':'')} aria-hidden="true"><Icon name="star" size={28}/></div>
    <div className={'corner drop'+(dragging?' show':'')+(dragging?.corner==='drop'?' hot':'')} aria-hidden="true"><Icon name="trash" size={28}/></div>
    {hold&&<i className="hold-ring" style={{left:hold.x,top:hold.y}} aria-hidden="true"/>}
    {picker&&<div className="picker-layer" role="dialog" aria-label="添加声音">
      <div className="picker-scrim" onPointerDown={()=>setPicker(null)}/>
      {picker.options.map((c,i)=>{const a=-Math.PI/2+i*2*Math.PI/picker.options.length;return <button key={c.id} className="picker-sound" style={{...tint(c),left:picker.x+Math.cos(a)*PICK_RADIUS,top:picker.y+Math.sin(a)*PICK_RADIUS,animationDelay:i*40+'ms'} as React.CSSProperties} aria-label={'添加'+c.title} onClick={()=>addPicked(c)}>{shortName(c)}</button>;})}
      <button className="picker-more" style={{left:picker.x,top:picker.y}} aria-label="打开声音库" onClick={()=>{setPicker(null);open('library');}}><Icon name="plus" size={20}/></button>
    </div>}
    <Sheet open={panel!==null} title={title} onClose={up} back={!!panel&&parentOf[panel]!==undefined}>
      {panel==='menu'&&<nav className="menu-list" aria-label="菜单">
        <div className="menu-group" role="group" aria-label="声音">
          <Row label="声音库" onClick={()=>open('library')}/>
          <Row label="睡眠定时" note={timed?clock(audio.remainingMs):minutesText(minutes)} onClick={()=>{setDraftMinutes(minutes);open('timer');}}/>
          <Row label="声音偏好" note={mood?moods.find(([key])=>key===mood)?.[1]:undefined} onClick={()=>open('taste')}/>
          <Row label="收藏与组合" onClick={()=>open('saved')}/>
        </div>
        <div className="menu-group" role="group" aria-label="账号">
          <Row label="登录与同步" note={accountState.user?.username??''} onClick={()=>open('account')}/>
          <Row label="夜聊" note="AI" onClick={()=>open('chat')}/>
        </div>
        <div className="menu-group" role="group" aria-label="帮助">
          <Row label="操作说明" onClick={()=>{close();setTutorial(true);}}/>
          <Row label="使用反馈" onClick={()=>open('feedback')}/>
          <Row label="服务说明" onClick={()=>open('notice')}/>
          {canUpdate&&<Row label="检查更新" note={update?'有新版本':''} onClick={()=>open('update')}/>}
        </div>
        <p className="menu-version">版本 {import.meta.env.VITE_APP_VERSION}</p>
        <footer className="menu-maker"><img src="/brand/zhiji-endorse-zh.svg" alt="知集软件出品" width="100" height="17"/><small>© 2026 知集软件</small></footer>
      </nav>}
      {panel==='library'&&<div className="quiet-form">
        <div className="quiet-tabs" role="group" aria-label="分类">{filters.map(([key,label])=><button key={key} className={filter===key?'on':''} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{label}</button>)}</div>
        {filter==='mixes'?recipes.filter(r=>'layers' in r).map(r=><button key={r.id} className="menu-row" onClick={()=>useLayers(recipeLayers(r))}><span>{r.name}</span></button>)
        :<>{(filter==='fiction'||filter==='knowledge')&&<p className="quiet-text">故事和知识由 AI 撰写，AI 合成语音。</p>}<div className="sound-list">{catalog.filter(c=>c.kind===filter&&!!c.approval).map(c=>{const on=scene.active.some(x=>x.id===c.id);return <button key={c.id} className={'sound-pick'+(on?' on':'')} aria-pressed={on} style={tint(c)} onClick={()=>toggle(c.id)}><i aria-hidden="true"/><span>{c.title}</span>{!c.loop&&<span className="menu-note">AI 合成 · {Math.round(c.durationMs/60000)} 分钟</span>}</button>;})}</div></>}
      </div>}
      {panel==='timer'&&<div className="quiet-form">
        <p className="timer-big">{timed?clock(audio.remainingMs):minutesText(draftMinutes)}</p>
        <p className="quiet-text center">{timed?'到点后声音慢慢变小，直到安静':'播放时开始计时'}</p>
        <label className="quiet-slider"><span>时长 <em>{minutesText(draftMinutes)}</em></span><input aria-label="定时时长" type="range" min="5" max="240" step="5" value={draftMinutes} style={fill(draftMinutes,5,240)} onChange={event=>setDraftMinutes(Number(event.target.value))}/></label>
        <button className="btn mint full" onClick={()=>startTimer(draftMinutes)}>从现在起 {minutesText(draftMinutes)}</button>
      </div>}
      {panel==='taste'&&<div className="quiet-form">
        <p className="quiet-text">“换一组”按这里挑声音。</p>
        <h3 className="quiet-heading">今晚想要</h3>
        <div className="choice-row">{moods.map(([key,label])=><button key={key} className={'choice'+(mood===key?' on':'')} aria-pressed={mood===key} onClick={()=>chooseMood(key)}>{label}</button>)}</div>
        <h3 className="quiet-heading">想听的人声</h3>
        <p className="quiet-text">点亮的主题才会配人声；都不点就只放环境声。</p>
        <Choices items={voiceChoices(catalog)} weights={weights} flip={flip}/>
        <h3 className="quiet-heading">喜欢的环境声</h3>
        <Choices items={bedChoices(catalog)} weights={weights} flip={flip}/>
        <div className="sheet-footer sticky"><button className="btn mint full" onClick={()=>{void shuffle();up();}}>按这些换一组</button></div>
      </div>}
      {panel==='saved'&&<div className="quiet-form">
        <button className="btn mint full" disabled={!scene.active.length} onClick={saveCombo}>保存现在这一组</button>
        {combos.map(combo=><div className="saved-row" key={combo.id}><button className="menu-row" onClick={()=>useLayers(combo.layers)}><span>{combo.name}</span></button><button className="quiet-x" aria-label={'删除'+combo.name} onClick={()=>{const next=combos.filter(c=>c.id!==combo.id);setCombos(next);void run(()=>account.persist('combos',next));}}><Icon name="close" size={18}/></button></div>)}
        {catalog.filter(c=>favorites.includes(c.id)).map(c=><div className="saved-row" key={c.id}><button className="menu-row" onClick={()=>useLayers([{contentId:c.id,gain:.6,loop:c.loop}])}><span>{c.title}</span></button><button className="quiet-x" aria-label={'取消收藏'+c.title} onClick={()=>favorite(c.id)}><Icon name="close" size={18}/></button></div>)}
        {!combos.length&&!favorites.length&&<p className="quiet-text center">还没有收藏。把气泡拖到左下角的星星，就能收藏这个声音。</p>}
      </div>}
      {panel==='account'&&<AccountPane account={account} state={accountState} admin={()=>open('admin')}/>}
      {panel==='feedback'&&<FeedbackPane state={accountState}/>}
      {panel==='admin'&&accountState.user?.role==='admin'&&<AdminPane/>}
      {panel==='update'&&<UpdatePane found={update} onFound={setUpdate}/>}
      {panel==='chat'&&<ChatPane state={accountState} login={()=>open('account')}/>}
      {panel==='notice'&&<div className="quiet-form notice">
        <p>账号、同步、反馈、夜聊和需要下载的声音由眠屿的服务器提供，服务器维护时这些功能会暂停；已经在手机上的声音仍能播放。</p>
        <p>默认的几种自然声和噪音装在 App 里，不用流量。其他环境声第一次用到时下载，故事和知识第一次播放时边下载边播放；下载完后断网也能听。</p>
        <p>登录后会保存用户名、加密后的密码，以及收藏、组合和声音偏好。发送反馈时会保存反馈内容。夜聊里说的话会发给 AI 模型服务来生成回复。</p>
        <p>“换一组”在你的手机上完成，只看你的声音偏好、今晚想要和听过的内容，不使用 AI 服务，也不把这些信息发出去。</p>
        <p>想注销账号、删除数据，在“登录与同步”里点“注销账号”。</p>
      </div>}
    </Sheet>
    <Tutorial open={tutorial} onClose={closeTutorial}/>
    {toast&&<div className={'toast'+(warning.test(toast)?' warn':'')} role="status"><Icon name={warning.test(toast)?'alert':'check'} size={18}/><span>{toast}</span></div>}
  </>;
}
