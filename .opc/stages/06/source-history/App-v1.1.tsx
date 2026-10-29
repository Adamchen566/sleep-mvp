import React,{useEffect,useRef,useState} from 'react';
import type {AudioEngine,Content,Layer,PlaybackSnapshot} from '@sleep/contracts';
import {catalog,recipes,recipeLayers,manuscripts} from './data/catalog';
import {getLocal,setLocal} from './storage/local';
import {Icon} from './components/Visuals';
import {SoundScene,AmbientBackground} from './components/SoundScene';
import {GlassPanel,type PanelAnchor} from './components/GlassPanel';
import {AccountController,type AccountState} from './services/account';
import {AccountPane,FeedbackPane,AdminPane} from './components/AccountTools';
import {ReadingPane} from './components/ReadingPane';
const account=new AccountController();

type SavedCombo={id:string;name:string;layers:Layer[]};
type Sheet='mix'|'timer'|'preferences'|'intent'|'info'|'rename'|'delete'|'account'|'feedback'|'admin'|'reading'|null;
const names:Record<string,string>={...Object.fromEntries(catalog.map(c=>[c.id,c.title])),rain:'细雨',waves:'海浪',forest:'林风',fire:'篝火',white:'白噪音',pink:'粉噪音',brown:'棕噪音',pages:'翻页'};
const blank:PlaybackSnapshot={status:'idle',revision:0,layers:[],remainingMs:0,durationMs:1800000,previewing:false,error:null};
const signature=(layers:Layer[])=>JSON.stringify(layers.map(l=>[l.contentId,Math.round(l.gain*100),l.loop]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));

function BubbleButton({label,icon,onClick,selected=false,large=false,children,disabled=false}:{label:string;icon:string;onClick:()=>void;selected?:boolean;large?:boolean;children?:React.ReactNode;disabled?:boolean}){
  return <button type="button" className={`bubble-button${selected?' selected':''}${large?' big-play':''}`} aria-label={label} title={label} aria-pressed={selected||undefined} onClick={onClick} disabled={disabled}><span className="button-icon" key={icon}><Icon name={icon} size={large?30:23}/></span>{children}</button>;
}
export default function App({engine}:{engine:AudioEngine}){
  const [tab,setTab]=useState('tonight'),[state,setState]=useState(blank),[current,setCurrent]=useState('rain');
  const [sheet,setSheet]=useState<Sheet>(null),[intent,setIntent]=useState('随意'),[filter,setFilter]=useState('all'),[savedTab,setSavedTab]=useState('sounds');
  const [favorites,setFavorites]=useState<string[]>([]),[combos,setCombos]=useState<SavedCombo[]>([]),[preferences,setPreferences]=useState<string[]>([]);
  const [toast,setToast]=useState(''),[renameId,setRenameId]=useState(''),[name,setName]=useState('');
  const [readingId,setReadingId]=useState('');
  const [accountState,setAccountState]=useState<AccountState>({user:null,quota:null,syncing:false,error:null}),[feedbackKind,setFeedbackKind]=useState<string|undefined>();
  const action=useRef(0),ready=useRef(false),localReady=useRef<Promise<unknown>>(Promise.resolve());
  const lastTrigger=useRef<PanelAnchor|null>(null),triggerNumber=useRef(0);
  const [panelAnchor,setPanelAnchor]=useState<PanelAnchor|null>(null),[pendingDelete,setPendingDelete]=useState('');
  const pressAnimations=useRef(new WeakMap<HTMLButtonElement,Animation>());
  const openSheet=(next:Exclude<Sheet,null>)=>{setPanelAnchor(lastTrigger.current);setSheet(next);};
  const captureClick=(event:React.MouseEvent)=>{
    const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('button'):null;
    if(!button||button.closest('.bubble-nav'))return;
    const rect=button.getBoundingClientRect();
    lastTrigger.current={left:rect.left,top:rect.top,width:rect.width,height:rect.height,key:++triggerNumber.current};
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    pressAnimations.current.get(button)?.cancel();
    const shadow=getComputedStyle(button).boxShadow;
    pressAnimations.current.set(button,button.animate([{boxShadow:shadow},{boxShadow:'0 0 0 11px rgba(180,207,212,.085)',offset:.4},{boxShadow:shadow}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'}));
  };
  useEffect(()=>engine.subscribe(setState),[engine]);
  useEffect(()=>{localReady.current=Promise.all([getLocal<string[]>('anonymous/favorites',[]),getLocal<SavedCombo[]>('anonymous/combos',[]),getLocal<boolean>('anonymous/onboarded',false),getLocal<string[]>('anonymous/preferences',[])]).then(([f,c,o,p])=>{setFavorites(f.filter(id=>catalog.some(x=>x.id===id)));setCombos(c);setPreferences(p);ready.current=true;if(!o&&!new URLSearchParams(location.search).has('preview'))openSheet('preferences');}).catch(()=>{ready.current=true;setToast('本机保存不可用');});},[]);
  useEffect(()=>{const unsubscribe=account.subscribe(setAccountState),data=account.onData(value=>{setFavorites(value.favorites.filter(id=>catalog.some(c=>c.id===id)));setCombos(value.combos);setPreferences(value.preferences);});void localReady.current.then(()=>account.restore()).catch(()=>{});return()=>{unsubscribe();data();};},[]);
  useEffect(()=>{if(!toast)return;const timeout=setTimeout(()=>setToast(''),2500);return()=>clearTimeout(timeout);},[toast]);
  const rec=catalog.find(x=>x.id===current)??catalog[0],playing=state.status==='playing';
  const active=state.layers.length?state.layers:state.status==='idle'?[{contentId:rec.id,gain:.65,loop:true}]:[];
  const activeIds=active.map(x=>x.contentId),multiple=active.length>1;
  const savedMix=combos.find(c=>signature(c.layers)===signature(active));
  const preset=recipes.find(c=>c.ids.length===active.length&&c.ids.every(id=>activeIds.includes(id)));
  const playingContent=catalog.find(c=>c.id===state.layers[0]?.contentId)??rec;
  const title=multiple?(savedMix?.name??preset?.name??active.map(l=>names[l.contentId]).join(' · ')):rec.title===playingContent.title||!state.layers.length?names[rec.id]:names[playingContent.id];
  const left=state.remainingMs>0?state.remainingMs:state.status==='ended'?0:state.durationMs;
  const time=`${Math.floor(left/60000).toString().padStart(2,'0')}:${Math.floor(left%60000/1000).toString().padStart(2,'0')}`;
  const run=async(fn:()=>Promise<unknown>)=>{try{await fn();}catch(error){setToast(error instanceof Error?error.message:'请重试');}};
  const play=async(content:Content)=>{
    const id=++action.current;setCurrent(content.id);
    await run(async()=>{await engine.switchTo([{contentId:content.id,gain:.65,loop:content.loop}],'manual');if(action.current===id&&!(await engine.snapshot()).status.startsWith('playing'))await engine.resume();});
  };
  const playMix=async(layers:Layer[])=>{
    const id=++action.current;setCurrent(layers[0]?.contentId??'rain');
    await run(async()=>{await engine.switchTo(layers,'manual');if(action.current===id&&(await engine.snapshot()).status!=='playing')await engine.resume();});
  };
  const toggle=async()=>{
    const id=++action.current;
    await run(async()=>{if(playing||state.previewing){await engine.pause();return;}if(!state.layers.length)await engine.switchTo(active.length?active:[{contentId:rec.id,gain:.65,loop:true}],'manual');if(action.current===id)await engine.resume();});
  };
  const candidatePool=(mode=intent)=>{
    const pool=catalog.filter(c=>!c.manualOnly&&(mode==='自然'?c.kind==='nature':mode==='放空'?c.kind==='noise'||c.kind==='asmr':true));
    const matched=pool.filter(c=>preferences.some(p=>c.tags.includes(p)||p==='ASMR'&&c.kind==='asmr'||p===names[c.id]));
    return matched.length?matched:pool;
  };
  const change=async(mode=intent)=>{
    const pool=candidatePool(mode);const index=pool.findIndex(x=>x.id===current);const next=pool[(index+1)%pool.length]??catalog[0];
    ++action.current;setCurrent(next.id);
    if(state.layers.length)await run(()=>engine.switchTo([{contentId:next.id,gain:.65,loop:next.loop}],'manual'));
  };
  const favorite=async(id:string)=>{const next=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];await run(async()=>{setFavorites(next);await account.persist('favorites',next);});};
  const toggleLayer=async(content:Content)=>{
    const selected=state.layers.length?state.layers:active,exists=selected.some(l=>l.contentId===content.id);
    if(!exists&&selected.length>=3){setToast('最多3种声音');return;}
    ++action.current;await run(()=>engine.switchTo(exists?selected.filter(l=>l.contentId!==content.id):[...selected,{contentId:content.id,gain:.5,loop:content.loop}],'manual'));
  };
  const deleteCombo=async(id:string)=>{setPendingDelete(id);openSheet('delete');};
  const confirmDelete=async()=>{await run(async()=>{const next=combos.filter(x=>x.id!==pendingDelete);setCombos(next);await account.persist('combos',next);setSheet(null);});};
  const bookmark=async()=>{
    if(!active.length)return;
    if(savedMix){await deleteCombo(savedMix.id);return;}
    const next=[...combos,{id:crypto.randomUUID(),name:active.map(l=>names[l.contentId]).join(' · '),layers:active.map(l=>({...l}))}];
    await run(async()=>{setCombos(next);await account.persist('combos',next);setToast('已保存');});
  };
  const savePreferences=async()=>{await run(async()=>{await setLocal('anonymous/onboarded',true);await account.persist('preferences',preferences);setSheet(null);});};
  const closeSheet=()=>{if(sheet==='preferences'&&ready.current){void run(async()=>{await setLocal('anonymous/onboarded',true);});}setSheet(null);};
  const saveName=async()=>{if(!name.trim())return;await run(async()=>{const next=combos.map(c=>c.id===renameId?{...c,name:name.trim().slice(0,30)}:c);setCombos(next);await account.persist('combos',next);setSheet(null);});};
  const navigate=(next:string)=>{setTab(next);setSheet(null);};
  const assetTitle=multiple?playingContent:rec;

  return <><AmbientBackground contentId={playingContent.id}/><div className="app-shell" onClickCapture={captureClick}>
    <header className="app-header"><button className="brand" aria-label="眠屿首页" onClick={()=>navigate('tonight')}><Icon name="moon" size={24}/><span>眠屿</span></button><div className="header-actions"><BubbleButton label="声音偏好" icon="settings" onClick={()=>openSheet('preferences')}/><BubbleButton label="关于预览" icon="info" onClick={()=>openSheet('info')}/></div></header>
    <main>
      {tab==='tonight'&&<section className="tonight" aria-label="今晚推荐">
        <div className={'sound-bubble'+(playing?' is-playing':'')}><SoundScene id={assetTitle.id}/>{multiple&&<div className="bubble-orbits" aria-hidden="true">{active.map(layer=><span key={layer.contentId}><Icon name={catalog.find(c=>c.id===layer.contentId)?.symbol??'noise'} size={19}/></span>)}</div>}</div>
        <h1 className="sound-title">{title}</h1>
        <div className="main-controls"><BubbleButton label={multiple?'保存组合':favorites.includes(rec.id)?'取消收藏':'收藏声音'} icon={multiple?'bookmark':'heart'} selected={multiple?!!savedMix:favorites.includes(rec.id)} onClick={()=>void(multiple?bookmark():favorite(rec.id))}/><BubbleButton label={playing?'暂停播放':'开始播放'} icon={playing?'pause':'play'} large onClick={()=>void toggle()}/><BubbleButton label="换一个" icon="shuffle" onClick={()=>void change()}/></div>
        <div className="quick-controls"><button className="control-pill" aria-label="睡眠定时" title="睡眠定时" onClick={()=>openSheet('timer')}><Icon name="clock" size={20}/><span className="tabular">{time}</span></button><button className="control-pill" aria-label="混音" title="混音" onClick={()=>openSheet('mix')}><Icon name="sliders" size={20}/><span>{active.length}</span></button><button className="control-pill intent-pill" aria-label="今晚状态" onClick={()=>openSheet('intent')}>{intent==='随意'?'状态':intent}<span aria-hidden="true">⌄</span></button></div>
        {state.status==='loading'&&<span className="loading-dot" role="status" aria-label="正在加载声音"/>}
        {state.status==='ended'&&<span className="end-status" role="status">已结束</span>}
      </section>}

      {tab==='sounds'&&<section className="library" aria-label="声音库"><div className="page-heading"><h1>声音</h1><BubbleButton label="混音" icon="sliders" onClick={()=>openSheet('mix')}>{state.layers.length>0&&<span className="count-dot">{state.layers.length}</span>}</BubbleButton></div>
        <div className="filter-row" role="group" aria-label="声音分类">{[['all','全部'],['nature','自然'],['noise','噪音'],['asmr','ASMR'],['knowledge','知识'],['fiction','故事'],['interview','访谈']].map(([id,label])=><button className={'filter-pill'+(filter===id?' selected':'')} key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
        <div className="sound-list">{catalog.filter(c=>filter==='all'||c.kind===filter).sort((a,b)=>Number(!!b.approval)-Number(!!a.approval)).map(c=><article className="sound-row" key={c.id} data-content-id={c.id}><button className="sound-select" aria-label={`播放${names[c.id]}`} onClick={()=>void play(c)}><span className="sound-icon" style={{color:c.color}}><Icon name={c.symbol} size={27}/></span><span>{names[c.id]}</span>{playing&&state.layers.some(l=>l.contentId===c.id)&&<span className="active-dot" aria-label="正在播放"/>}</button><BubbleButton label={`${state.layers.some(l=>l.contentId===c.id)?'移出':'加入'}组合：${names[c.id]}`} icon={state.layers.some(l=>l.contentId===c.id)?'check':'plus'} selected={state.layers.some(l=>l.contentId===c.id)} onClick={()=>void toggleLayer(c)}/></article>)}{manuscripts.filter(c=>filter==='all'||c.kind===filter).map(c=><article className="sound-row manuscript-row" key={c.id} data-manuscript-id={c.id}><button className="sound-select" aria-label={`阅读${c.title}`} onClick={()=>{setReadingId(c.id);openSheet('reading');}}><span className="sound-icon"><Icon name="pages" size={27}/></span><span>{c.title}</span><span className="draft-tag">文稿</span></button></article>)}</div>
        {(filter==='all'||filter==='nature'||filter==='noise'||filter==='asmr')&&<div className="recipe-strip" aria-label="组合配方">{recipes.filter(recipe=>'layers' in recipe).map(recipe=><button className="recipe-bubble" key={recipe.id} aria-label={`播放组合${recipe.name}`} title={recipe.name} onClick={()=>void playMix(recipeLayers(recipe))}><span className="recipe-symbols">{recipe.ids.map(id=><Icon key={id} name={catalog.find(c=>c.id===id)!.symbol} size={22}/>)}</span><span>{recipe.name}</span></button>)}</div>}
      </section>}

      {tab==='saved'&&<section className="library" aria-label="收藏"><div className="page-heading"><h1>收藏</h1></div><div className="filter-row" role="group" aria-label="收藏分类">{[['sounds','声音'],['mixes','组合']].map(([id,label])=><button key={id} className={'filter-pill'+(savedTab===id?' selected':'')} aria-pressed={savedTab===id} onClick={()=>setSavedTab(id)}>{label}</button>)}</div>
        {savedTab==='sounds'&&(favorites.length?<div className="sound-list">{favorites.map(id=>{const c=catalog.find(x=>x.id===id)!;return <article className="sound-row" key={id}><button className="sound-select" aria-label={`播放收藏${names[id]}`} onClick={()=>void play(c)}><span className="sound-icon" style={{color:c.color}}><Icon name={c.symbol} size={26}/></span><span>{names[id]}</span></button><BubbleButton label={`取消收藏${names[id]}`} icon="heart" selected onClick={()=>void favorite(id)}/></article>;})}</div>:<div className="empty-bubble"><Icon name="heart" size={36}/><BubbleButton label="选择声音" icon="plus" onClick={()=>navigate('sounds')}/></div>)}
        {savedTab==='mixes'&&(combos.length?<div className="sound-list">{combos.map(c=><article className="sound-row saved-row" key={c.id}><button className="sound-select" aria-label={`播放组合${c.name}`} onClick={()=>void playMix(c.layers)}><span className="sound-icon"><Icon name="sliders" size={25}/></span><span>{c.name}</span></button><BubbleButton label={`重命名${c.name}`} icon="edit" onClick={()=>{setRenameId(c.id);setName(c.name);openSheet('rename');}}/><BubbleButton label={`删除组合${c.name}`} icon="trash" onClick={()=>void deleteCombo(c.id)}/></article>)}</div>:<div className="empty-bubble"><Icon name="bookmark" size={36}/><BubbleButton label="创建组合" icon="plus" onClick={()=>{openSheet('mix');}}/></div>)}
      </section>}
    </main>

    <div className="bottom-area">{tab!=='tonight'&&state.layers.length>0&&<div className="mini-player"><button className="mini-title" aria-label="返回播放" onClick={()=>navigate('tonight')}><span className="mini-symbol"><Icon name={playingContent.symbol} size={23}/></span><span>{multiple?title:names[playingContent.id]}</span></button><button className="mini-time" aria-label="睡眠定时" onClick={()=>openSheet('timer')}>{time}</button><BubbleButton label={playing?'暂停播放':'开始播放'} icon={playing?'pause':'play'} selected onClick={()=>void toggle()}/></div>}
      <nav className="bubble-nav" aria-label="主要导航">{[['tonight','moon','今晚'],['sounds','waves','声音'],['saved','heart','收藏']].map(([id,icon,label])=><button key={id} className={tab===id?'active':''} aria-label={label} title={label} aria-current={tab===id?'page':undefined} onClick={()=>navigate(id)}><Icon name={icon} size={24}/></button>)}</nav>
    </div>

    <GlassPanel open={sheet!==null} anchor={panelAnchor} title={sheet==='mix'?'混音':sheet==='timer'?'定时':sheet==='preferences'?'声音偏好':sheet==='intent'?'今晚状态':sheet==='rename'?'组合名称':sheet==='delete'?'删除组合':sheet==='account'?'账号':sheet==='feedback'?'反馈':sheet==='admin'?'处理反馈':sheet==='reading'?manuscripts.find(c=>c.id===readingId)?.title??'文稿':'来源与说明'} onClose={closeSheet}>
      {sheet==='mix'&&<><div className="mix-tracks">{active.map(layer=>{const c=catalog.find(x=>x.id===layer.contentId)!;return <div className="mix-track" key={layer.contentId}><span className="sound-icon" style={{color:c.color}}><Icon name={c.symbol} size={24}/></span><div className="mix-slider"><label htmlFor={`volume-${c.id}`}>{names[c.id]}</label><input id={`volume-${c.id}`} aria-label={`${names[c.id]}音量`} type="range" min="0" max="100" value={Math.round(layer.gain*100)} onChange={event=>{const gain=Number(event.target.value)/100;void run(async()=>{if(!state.layers.length)await engine.switchTo(active.map(x=>x.contentId===c.id?{...x,gain}:x),'manual');else await engine.setGain(c.id,gain);});}}/></div><BubbleButton label={`移除${names[c.id]}`} icon="close" onClick={()=>{++action.current;void run(()=>engine.switchTo(active.filter(x=>x.contentId!==c.id),'manual'));}}/></div>;})}</div><div className="sheet-actions"><span className="track-count">{active.length}/3</span><BubbleButton label="添加声音" icon="plus" onClick={()=>navigate('sounds')}/><BubbleButton label={savedMix?'删除已保存组合':'保存组合'} icon="bookmark" selected={!!savedMix} onClick={()=>void bookmark()}/></div></>}
      {sheet==='timer'&&<div className="timer-options">{([15,30,60] as const).map(minutes=><button key={minutes} className={'timer-choice'+(state.durationMs===minutes*60000?' selected':'')} aria-label={`${minutes}分钟`} aria-pressed={state.durationMs===minutes*60000} onClick={()=>void run(async()=>{await engine.setTimer(minutes);setSheet(null);})}>{minutes}<span aria-hidden="true">′</span></button>)}</div>}
      {sheet==='intent'&&<div className="choice-bubbles">{['随意','放空','自然'].map(mode=><button key={mode} className={'filter-pill'+(mode===intent?' selected':'')} aria-pressed={mode===intent} onClick={()=>{setIntent(mode);setSheet(null);void change(mode);}}>{mode}</button>)}</div>}
      {sheet==='preferences'&&<><div className="choice-bubbles preference-bubbles">{['雨声','海浪','森林','白噪音','ASMR'].map(value=><button key={value} className={'filter-pill'+(preferences.includes(value)?' selected':'')} aria-pressed={preferences.includes(value)} onClick={()=>setPreferences(preferences.includes(value)?preferences.filter(x=>x!==value):[...preferences,value])}>{value}</button>)}</div><div className="sheet-actions"><BubbleButton label="账号" icon="user" onClick={()=>openSheet('account')}/><BubbleButton label="反馈" icon="message" onClick={()=>openSheet('feedback')}/><BubbleButton label="保存偏好" icon="check" selected onClick={()=>void savePreferences()}/></div></>}
      {sheet==='rename'&&<form onSubmit={event=>{event.preventDefault();void saveName();}}><input className="name-input" aria-label="组合名称" autoFocus maxLength={30} value={name} onChange={event=>setName(event.target.value)}/><div className="sheet-actions"><BubbleButton label="保存名称" icon="check" selected onClick={()=>void saveName()}/></div></form>}
      {sheet==='delete'&&<div className="sheet-actions"><BubbleButton label="取消删除" icon="close" onClick={closeSheet}/><BubbleButton label="确认删除" icon="trash" selected onClick={()=>void confirmDelete()}/></div>}
      {sheet==='account'&&<AccountPane account={account} state={accountState} feedback={()=>{setFeedbackKind('quota');openSheet('feedback');}} admin={()=>openSheet('admin')}/>}
      {sheet==='feedback'&&<FeedbackPane account={account} state={accountState} initialKind={feedbackKind} login={()=>openSheet('account')}/>}
      {sheet==='admin'&&accountState.user?.role==='admin'&&<AdminPane/>}
      {sheet==='reading'&&<ReadingPane id={readingId}/>}
      {sheet==='info'&&<div className="preview-info source-info">{(state.layers.length?state.layers:[{contentId:rec.id}]).map(layer=>{const c=catalog.find(x=>x.id===layer.contentId)!;return <article key={c.id}><p>{names[c.id]}{c.kind==='interview'?' · 英语':''}</p><p>{c.source}</p>{c.licenseName&&<p>{c.licenseName}</p>}<div className="source-links">{c.sourceUrl&&<a href={c.sourceUrl} target="_blank" rel="noreferrer">原始来源</a>}{c.licenseUrl&&<a href={c.licenseUrl} target="_blank" rel="noreferrer">使用许可</a>}</div></article>;})}</div>}
    </GlassPanel>
    {(toast||state.error)&&<div className="toast" role="status">{toast||state.error}</div>}
  </div></>;
}
