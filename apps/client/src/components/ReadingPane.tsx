import React from 'react';
import {catalog,manuscripts} from '../data/catalog';
export function ReadingPane({id}:{id:string}){
  const item=manuscripts.find(x=>x.id===id);if(!item)return null;
  return <article className="reading-pane"><p className="muted">{item.kind==='knowledge'?'知识':'虚构'} · AI生成文稿{catalog.some(c=>c.id===id)?' · 可在声音库收听':' · 暂无人声'}</p><div className="reading-body">{item.body.split(/\n\s*\n/).map((text,index)=><p key={index}>{text}</p>)}</div></article>;
}
