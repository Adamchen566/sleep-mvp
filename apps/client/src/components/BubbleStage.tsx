import React,{useRef,useState} from 'react';
import {catalog} from '../data/catalog';
import {clamp,defaultPoint,openSpot,visual,type BubbleItem,type Point} from '../data/bubble-design';
import {Icon} from './Visuals';
type Props={items:BubbleItem[];width:number;height:number;volume:(id:string,value:number)=>void;position:(id:string,point:Point)=>void;stopped?:string[];sinking?:string|null;leaving?:string|null;
  tap?:(item:BubbleItem)=>void;drag?:(item:BubbleItem,x:number,y:number)=>void;drop?:(item:BubbleItem,x:number,y:number,start:Point)=>void;remove?:(item:BubbleItem)=>void};
// One finger moves a bubble (and, while it moves, the screen offers its corners for keeping or removing it); a tap pauses or resumes just that sound;
// holding it still for a moment shows a volume ring, and sliding up or down then changes its volume (one-finger volume);
// two fingers pinch it to change its size (= volume); a mouse uses the corner handle or the wheel.
const HOLD_MS=450,PX_PER_STEP=.5;
export function BubbleStage({items,width,height,volume,position,stopped=[],sinking=null,leaving=null,tap,drag,drop,remove}:Props){
  const gesture=useRef<{id:string;pointer:number;x:number;y:number;cx:number;cy:number;r:number;volume:number;point:Point;resize:boolean;moved:boolean;adjusting:boolean;timer:number}|null>(null);
  const [ring,setRing]=useState<string|null>(null),ringTimer=useRef(0);
  const showRing=(id:string|null,delay=0)=>{clearTimeout(ringTimer.current);if(delay)ringTimer.current=window.setTimeout(()=>setRing(id),delay);else setRing(id);};
  const pointers=useRef(new Map<number,{x:number;y:number}>()),pinch=useRef<{id:string;distance:number;diameter:number}|null>(null);
  // Bubbles shrink as more sounds are added, and on a short screen, so a dozen still fit on a phone.
  const mobile=width<650,shrink=Math.max(.38,Math.max(.5,Math.sqrt(3/Math.max(3,items.length)))*Math.min(1,height/420)),coefficient=(mobile?1.02:1.65)*shrink,base=(mobile?100:150)*shrink;
  const placed=items.flatMap(item=>item.position?[item.position]:[]);
  const points=items.map((item,index)=>{if(item.position)return item.position;const p=items.length<=3?defaultPoint(index,mobile):openSpot(placed,mobile,width,height);placed.push(p);return p;});
  const spread=()=>{const [a,b]=[...pointers.current.values()];return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));};
  const startPinch=(stage:HTMLElement)=>{const [a,b]=[...pointers.current.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    // The bubble the first finger is holding, otherwise the bubble nearest to the middle of the two fingers.
    let id=gesture.current?.id;if(!id){let best=Infinity;stage.querySelectorAll<HTMLElement>('[data-id]').forEach(el=>{const r=el.getBoundingClientRect(),d=Math.hypot(r.left+r.width/2-mx,r.top+r.height/2-my);if(d<best){best=d;id=el.dataset.id;}});}
    const item=items.find(x=>x.id===id);if(!item)return;if(gesture.current)clearTimeout(gesture.current.timer);gesture.current=null;showRing(null);pinch.current={id:item.id,distance:spread(),diameter:base+item.volume*coefficient};stage.classList.add('manipulating');};
  const release=(event:React.PointerEvent<HTMLElement>)=>{pointers.current.delete(event.pointerId);if(pointers.current.size<2&&pinch.current){pinch.current=null;event.currentTarget.classList.remove('manipulating');}};
  return <div id="bubbles"
    onPointerDown={event=>{if(event.pointerType==='mouse'&&event.button!==0)return;pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});
      // Fingers that start between bubbles are captured here so their release is always seen (bubbles capture their own).
      if(!(event.target as Element).closest('.bubble'))event.currentTarget.setPointerCapture(event.pointerId);if(pointers.current.size===2){event.currentTarget.setPointerCapture(event.pointerId);startPinch(event.currentTarget);}}}
    onPointerMove={event=>{if(!pointers.current.has(event.pointerId))return;pointers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});const p=pinch.current;if(p&&pointers.current.size>=2)volume(p.id,(p.diameter*spread()/p.distance-base)/coefficient);}}
    onPointerUp={release} onPointerCancel={release}
    onWheel={event=>{const id=(event.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id,item=items.find(x=>x.id===id);if(item&&event.deltaY)volume(item.id,item.volume-Math.sign(event.deltaY)*4);}}>
    {items.map((item,index)=>{const c=catalog.find(c=>c.id===item.id);if(!c)return null;const v=visual(c),diameter=base+item.volume*coefficient,point=points[index],margin=diameter/2+12,left=clamp(point.x*width,margin,Math.max(margin,width-margin)),top=clamp(point.y*height,margin,Math.max(margin,height-margin));return <div key={item.id} className={'bubble-position theme-'+v.theme+(stopped.includes(item.id)?' is-stopped':'')+(sinking===item.id?' is-sinking':'')+(leaving===item.id?' is-leaving':'')} data-id={item.id} style={{'--rgb':v.rgb,'--delay':-index*2.4+'s',width:diameter,height:diameter,left,top} as React.CSSProperties}>
      <svg className={'volume-ring'+(ring===item.id?' on':'')} viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" pathLength="100"/><circle className="fill" cx="50" cy="50" r="47" pathLength="100" style={{strokeDashoffset:100-item.volume}}/></svg>
      <div className="bubble" role="slider" tabIndex={0} aria-label={c.title+(stopped.includes(item.id)?'，已暂停':'')+'音量，按住后上下滑、双指捏合或方向键调节，回车键暂停或继续'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.volume} aria-valuetext={item.volume+'%'}
      onPointerDown={event=>{if(event.button!==0||pointers.current.size>0)return;const rect=event.currentTarget.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2,r=Math.hypot(event.clientX-cx,event.clientY-cy);const g={id:item.id,pointer:event.pointerId,x:event.clientX,y:event.clientY,cx,cy,r,volume:item.volume,point,resize:!!(event.target as Element).closest('.resize-handle'),moved:false,adjusting:false,timer:0};
        g.timer=window.setTimeout(()=>{if(gesture.current!==g||g.moved||g.resize)return;g.adjusting=true;showRing(item.id);navigator.vibrate?.(10);},HOLD_MS);gesture.current=g;event.currentTarget.setPointerCapture(event.pointerId);}}
      onPointerMove={event=>{const g=gesture.current;if(!g||g.id!==item.id||g.pointer!==event.pointerId)return;if(g.adjusting){volume(item.id,g.volume+(g.y-event.clientY)*PX_PER_STEP);return;}const dx=event.clientX-g.x,dy=event.clientY-g.y;if(Math.hypot(dx,dy)<8&&!g.moved)return;clearTimeout(g.timer);g.moved=true;event.currentTarget.parentElement?.classList.add('manipulating');if(g.resize)volume(item.id,g.volume+(Math.hypot(event.clientX-g.cx,event.clientY-g.cy)-g.r)*2/coefficient);else {position(item.id,{x:clamp(g.point.x+dx/width,margin/width,Math.max(margin/width,1-margin/width)),y:clamp(g.point.y+dy/height,margin/height,Math.max(margin/height,1-margin/height))});drag?.(item,event.clientX,event.clientY);}}}
      onPointerUp={event=>{const g=gesture.current;if(!g||g.pointer!==event.pointerId)return;gesture.current=null;clearTimeout(g.timer);if(g.adjusting){showRing(null,700);return;}event.currentTarget.parentElement?.classList.remove('manipulating');if(!g.moved)tap?.(item);else if(!g.resize)drop?.(item,event.clientX,event.clientY,g.point);}}
      onPointerCancel={event=>{const g=gesture.current;gesture.current=null;if(g){clearTimeout(g.timer);if(g.adjusting){showRing(null,700);return;}}if(g?.moved&&!g.resize)drop?.(item,-1,-1,g.point);event.currentTarget.parentElement?.classList.remove('manipulating');}}
      onKeyDown={event=>{if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','Home','End'].includes(event.key)){event.preventDefault();volume(item.id,event.key==='Home'?0:event.key==='End'?100:item.volume+(['ArrowUp','ArrowRight'].includes(event.key)?5:-5));}else if(event.key==='Enter'||event.key===' '){event.preventDefault();tap?.(item);}else if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();remove?.(item);}}}><div className="bubble-content"><h2>{v.label}</h2><span className="bubble-volume">{item.volume}</span></div><span className="resize-handle" aria-hidden="true"><Icon name="resize" size={14}/></span></div></div>;})}</div>;
}
