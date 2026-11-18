import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Visuals';

type Props={open:boolean;title:string;children:React.ReactNode;onClose:()=>void;back?:boolean};
// With `back`, the sheet is a page inside the menu: its header shows a back arrow, and closing it returns to the menu.
/** Bottom sheet: keeps its last content while sliding away, traps focus and makes the page behind it inert. */
export function Sheet({open,title,children,onClose,back=false}:Props){
  const [present,setPresent]=useState(open),[shown,setShown]=useState(false);
  const panel=useRef<HTMLElement>(null),closeRef=useRef(onClose);closeRef.current=onClose;
  const retained=useRef({title,children,back});if(open)retained.current={title,children,back};
  useLayoutEffect(()=>{if(open)setPresent(true);},[open]);
  useEffect(()=>{
    if(!present)return;
    if(open){const frame=requestAnimationFrame(()=>setShown(true));return()=>cancelAnimationFrame(frame);}
    setShown(false);const timer=setTimeout(()=>setPresent(false),matchMedia('(prefers-reduced-motion: reduce)').matches?0:320);return()=>clearTimeout(timer);
  },[open,present]);
  useLayoutEffect(()=>{
    if(!present)return;
    const previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;document.body.style.overflow='hidden';
    const background=Array.from(document.querySelectorAll<HTMLElement>('.app-shell'));
    const inertBefore=background.map(node=>node.inert),hiddenBefore=background.map(node=>node.getAttribute('aria-hidden'));
    background.forEach(node=>{node.inert=true;node.setAttribute('aria-hidden','true');});
    const key=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();closeRef.current();}
      if(event.key==='Tab'){
        const controls=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href],[tabindex="0"]')??[]);
        if(!controls.length)return;
        const first=controls[0],last=controls[controls.length-1];
        if(event.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){event.preventDefault();last.focus();}
        else if(!event.shiftKey&&(document.activeElement===last||document.activeElement===panel.current)){event.preventDefault();first.focus();}
      }
    };
    document.addEventListener('keydown',key);
    return()=>{
      document.body.style.overflow=overflow;background.forEach((node,index)=>{node.inert=inertBefore[index];const old=hiddenBefore[index];if(old===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',old);});
      document.removeEventListener('keydown',key);if(previous?.isConnected)previous.focus({preventScroll:true});
    };
  },[present]);
  // Moving between panels (menu → account) swaps the content in place; focus follows the new content.
  useEffect(()=>{if(!open||!present)return;const input=panel.current?.querySelector<HTMLElement>('input:not([type=range]),textarea');(input??panel.current)?.focus({preventScroll:true});},[open,present,title]);
  if(!present)return null;
  const view=retained.current;
  return createPortal(<div className="sheet-layer" data-state={open&&shown?'open':'closed'}>
    <div className="sheet-scrim" onClick={()=>{if(open)closeRef.current();}}/>
    <section ref={panel} className="sheet" role="dialog" aria-modal="true" aria-label={view.title} tabIndex={-1}>
      <div className="sheet-grab" aria-hidden="true"/>
      <div className={'sheet-head'+(view.back?' has-back':'')}>{view.back&&<button type="button" className="circle-button sm sheet-back" aria-label="返回菜单" onClick={()=>closeRef.current()}><Icon name="back" size={20}/></button>}<h2>{view.title}</h2>{!view.back&&<button type="button" className="circle-button sm" aria-label="关闭" onClick={()=>closeRef.current()}><Icon name="close" size={18}/></button>}</div>
      <div className="sheet-body">{view.children}</div>
    </section>
  </div>,document.body);
}
