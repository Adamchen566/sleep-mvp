import React,{useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Visuals';

export type PanelAnchor={left:number;top:number;width:number;height:number;key:number};
type Props={open:boolean;title:string;anchor:PanelAnchor|null;children:React.ReactNode;onClose:()=>void;width?:number};
/** Only the glass surface morphs; content keeps its size and fades in without stretched text. */
export function GlassPanel({open,title,anchor,children,onClose,width:preferredWidth=420}:Props){
  const [present,setPresent]=useState(open);
  const shell=useRef<HTMLElement>(null),surface=useRef<HTMLDivElement>(null),content=useRef<HTMLDivElement>(null),veil=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const retained=useRef({title,children});if(open)retained.current={title,children};
  const position=useRef({left:0,top:0,width:0,height:0});
  const motion=useRef<Animation[]>([]),generation=useRef(0),opener=useRef<HTMLElement|null>(null);
  useLayoutEffect(()=>{if(open)setPresent(true);},[open]);
  useLayoutEffect(()=>{
    if(!present)return;
    const previous=document.activeElement as HTMLElement|null;opener.current=previous;
    const overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    const background=Array.from(document.querySelectorAll<HTMLElement>('.app-header,main,.bottom-area'));
    const inertBefore=background.map(node=>node.inert),hiddenBefore=background.map(node=>node.getAttribute('aria-hidden'));
    background.forEach(node=>{node.inert=true;node.setAttribute('aria-hidden','true');});
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();}
      if(event.key==='Tab'){
        const controls=Array.from(shell.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex="0"]')??[]);
        if(!controls.length)return;
        const first=controls[0],last=controls[controls.length-1];
        if(event.shiftKey&&(document.activeElement===first||document.activeElement===shell.current)){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===shell.current)){event.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',key);
    return()=>{
      generation.current++;motion.current.forEach(item=>item.cancel());
      document.body.style.overflow=overflow;background.forEach((node,index)=>{node.inert=inertBefore[index];const old=hiddenBefore[index];if(old===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',old);});
      document.removeEventListener('keydown',key);if(previous?.isConnected)previous.focus({preventScroll:true});
    };
  },[present]);

  useLayoutEffect(()=>{
    if(!present||!shell.current||!surface.current||!content.current||!veil.current)return;
    const id=++generation.current;
    motion.current.forEach(item=>item.cancel());motion.current=[];
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=reduced?1:380,easing='cubic-bezier(.22,1,.36,1)';
    const animate=(element:HTMLElement,frames:Keyframe[],options:KeyframeAnimationOptions)=>{
      const animation=element.animate(frames,{fill:'both',...options});motion.current.push(animation);return animation;
    };
    const updatePosition=()=>{
      const margin=16,width=Math.min(preferredWidth,innerWidth-margin*2),maxHeight=Math.max(120,innerHeight-margin*2);
      shell.current!.style.width=`${width}px`;content.current!.style.maxHeight=`${maxHeight}px`;
      const height=Math.min(content.current!.getBoundingClientRect().height,maxHeight);
      const origin=anchor??{left:innerWidth/2-26,top:innerHeight/2-26,width:52,height:52,key:0};
      const left=Math.max(margin,Math.min(innerWidth-width-margin,origin.left+origin.width/2-width/2));
      const below=origin.top+origin.height+12,above=origin.top-height-12;
      const preferred=below+height<=innerHeight-margin?below:above>=margin?above:origin.top+origin.height/2-height/2;
      const top=Math.max(margin,Math.min(innerHeight-height-margin,preferred));
      position.current={left,top,width,height};
      Object.assign(shell.current!.style,{left:`${left}px`,top:`${top}px`,height:`${height}px`,visibility:'visible'});
    };
    if(open)updatePosition();
    const box=position.current,origin=anchor??{left:innerWidth/2-26,top:innerHeight/2-26,width:52,height:52,key:0};
    const sx=Math.max(.025,origin.width/box.width),sy=Math.max(.025,origin.height/box.height);
    const radius=Math.min(origin.width,origin.height)/2;
    const collapsed={transform:`translate(${origin.left-box.left}px,${origin.top-box.top}px) scale(${sx},${sy})`,borderRadius:`${radius/sx}px / ${radius/sy}px`,opacity:.42};
    const expanded={transform:'translate(0px,0px) scale(1,1)',borderRadius:'34px',opacity:1};
    const shape=animate(surface.current,open?[collapsed,expanded]:[expanded,collapsed],{duration:open?duration:reduced?1:280,easing});
    animate(content.current,open?[{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}]:[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(3px)'}],{duration:reduced?1:open?220:115,delay:open&&!reduced?90:0,easing});
    animate(veil.current,open?[{opacity:0},{opacity:1}]:[{opacity:1},{opacity:0}],{duration:reduced?1:open?240:230,easing:'ease'});
    if(open){const input=content.current.querySelector<HTMLElement>('input,textarea,select');(input??shell.current).focus({preventScroll:true});}
    else{void shape.finished.then(()=>{if(generation.current===id)setPresent(false);}).catch(()=>{});}
    const resized=()=>{if(open)updatePosition();};window.addEventListener('resize',resized);
    const observer=new ResizeObserver(()=>{if(open)updatePosition();});observer.observe(content.current);
    return()=>{window.removeEventListener('resize',resized);observer.disconnect();};
  },[open,present,anchor?.key,preferredWidth]);

  if(!present)return null;
  return createPortal(<div className="glass-layer" data-open={open?'true':'false'}><div ref={veil} className="glass-veil" onClick={()=>{if(open)closeRef.current();}}/><section className="glass-panel" ref={shell} role="dialog" aria-modal="true" aria-label={retained.current.title} tabIndex={-1} data-state={open?'open':'closing'} style={{visibility:'hidden'}}><div className="glass-panel-surface" ref={surface}/><div className="glass-panel-content" ref={content}><div className="sheet-heading"><h2>{retained.current.title}</h2><button type="button" className="bubble-button glass-close" aria-label="关闭" title="关闭" onClick={()=>closeRef.current()}><Icon name="close" size={22}/></button></div>{retained.current.children}</div></section></div>,document.body);
}
