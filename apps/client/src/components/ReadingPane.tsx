import React from 'react';
import {manuscripts} from '../data/catalog';
export function ReadingPane({id}:{id:string}){
  const item=manuscripts.find(x=>x.id===id);if(!item)return null;
  const sources=item.sources.filter((x,index,list)=>/^https?:\/\//.test(x.original_url)&&list.findIndex(y=>y.original_url===x.original_url)===index);
  return <article className="reading-pane"><p className="muted">{item.kind==='knowledge'?'知识':'虚构'} · AI生成文稿 · 暂无人声</p><div className="reading-body">{item.body.split(/\n\s*\n/).map((text,index)=><p key={index}>{text}</p>)}</div>{sources.length>0&&<div className="reading-sources" aria-label="稿件来源">{sources.map(source=><a key={source.original_url} href={source.original_url} target="_blank" rel="noreferrer">{source.title}</a>)}</div>}</article>;
}
