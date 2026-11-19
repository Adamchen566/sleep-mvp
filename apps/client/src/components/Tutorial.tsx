import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Visuals';

// The gestures of the main screen, one per page, each with a looping illustration. Shown once on first launch and again
// from the menu (操作说明). Closing it on any page counts as seen.
const R='168 200 232',F='244 197 168',P='217 203 163';
const orb=(rgb:string,style:React.CSSProperties,className='')=><i className={'tu-orb '+className} style={{'--rgb':rgb,...style} as React.CSSProperties}/>;
const finger=(style:React.CSSProperties,className:string)=><i className={'tu-finger '+className} style={style}/>;
const steps:{title:string;text:string;art:React.ReactNode}[]=[
  {title:'轻点背景',text:'播放或暂停。暂停时气泡会变暗。',art:<>{orb(R,{left:40,top:40,width:70,height:70},'tu-dim')}{orb(F,{left:150,top:90,width:56,height:56},'tu-dim')}{finger({left:200,top:52},'tu-tap')}</>},
  {title:'长按背景',text:'按住不放，等一圈扩开，手指周围会冒出几种声音，点一个就加在那里。菜单在右上角的三个点。',art:<>{orb(R,{left:30,top:30,width:56,height:56})}<i className="tu-hold" style={{left:160,top:100}}/>{finger({left:160,top:100},'tu-show')}{[[160,48,F],[212,100,P],[160,152,R],[108,100,'140 184 220']].map(([x,y,rgb],i)=>orb(rgb as string,{left:x as number,top:y as number,width:40,height:40,animationDelay:i*.08+'s'},'tu-pop'))}</>},
  {title:'轻点气泡',text:'只暂停这一种声音，变成虚线圈；再点一下，从停下的地方接着放。',art:<>{orb(P,{left:90,top:55,width:90,height:90},'tu-mute')}{finger({left:135,top:100},'tu-tap')}</>},
  {title:'调音量',text:'按住气泡不动，等一圈音量环出现，再往上滑变大、往下滑变小。也可以用两根手指捏合。',art:<><svg className="tu-ring" viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="66"/><circle className="fill" cx="75" cy="75" r="66"/></svg>{orb(R,{left:'50%',top:'50%',width:76,height:76},'tu-grow')}{finger({left:'52%',top:120},'tu-slide')}</>},
  {title:'拖动气泡',text:'可以换位置。拖到左下角的星星就收藏，拖到右下角的垃圾桶就移出。',art:<><div className="tu-corner keep"><Icon name="star" size={20}/></div><div className="tu-corner drop"><Icon name="trash" size={20}/></div><div className="tu-drag" style={{left:105,top:45}}>{orb(P,{position:'relative',width:64,height:64})}{finger({left:32,top:32},'')}</div></>},
  {title:'换一组',text:'点底部中间的小图标，按你的偏好换一组声音。偏好在菜单里改。',art:<>{orb(R,{left:50,top:35,width:66,height:66},'tu-swap')}{orb(F,{left:150,top:70,width:54,height:54},'tu-swap')}<span className="tu-shuffle"><Icon name="shuffle" size={26}/></span>{finger({left:'50%',top:170},'tu-tap')}</>},
];
export function Tutorial({open,onClose}:{open:boolean;onClose:()=>void}){
  const [page,setPage]=useState(0),card=useRef<HTMLElement>(null);
  useEffect(()=>{if(!open)return;setPage(0);card.current?.focus({preventScroll:true});const key=(event:KeyboardEvent)=>{if(event.key==='Escape')onClose();else if(event.key==='ArrowRight')setPage(p=>Math.min(steps.length-1,p+1));else if(event.key==='ArrowLeft')setPage(p=>Math.max(0,p-1));};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[open]);
  if(!open)return null;
  const step=steps[page],last=page===steps.length-1;
  return createPortal(<div className="tutorial-layer">
    <div className="tutorial-scrim" onClick={onClose}/>
    <section ref={card} className="tutorial-card" role="dialog" aria-modal="true" aria-label="操作说明" tabIndex={-1}>
      <div className="tutorial-top"><span>{page+1} / {steps.length}</span><button onClick={onClose}>跳过</button></div>
      <div className="tutorial-art" key={page} aria-hidden="true">{step.art}</div>
      <h2 className="tutorial-title">{step.title}</h2>
      <p className="tutorial-text">{step.text}</p>
      <div className="tutorial-dots" aria-hidden="true">{steps.map((_,i)=><i key={i} className={i===page?'on':''}/>)}</div>
      <div className="tutorial-actions">
        <button className="btn ghost" disabled={page===0} onClick={()=>setPage(page-1)}>上一步</button>
        <button className="btn mint" onClick={()=>last?onClose():setPage(page+1)}>{last?'知道了':'下一步'}</button>
      </div>
    </section>
  </div>,document.body);
}
