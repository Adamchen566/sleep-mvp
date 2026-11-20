import React,{useEffect,useRef,useState} from 'react';
import {api} from '../services/api';
import {getLocal,setLocal} from '../storage/local';
import type {AccountState} from '../services/account';
import avatar from '../assets/muli-avatar.svg';
import './chat.css';

// Night-time chat. Replies come from the server's /v1/chat, which relays to the AI gateway; the gateway key never reaches the phone.
// History stays on this phone only (per account) and is cut to the newest turns the server accepts.
type Message={role:'user'|'assistant';content:string};
const KEEP=20,MAX_CHARS=1000;
const message=(error:unknown)=>error instanceof Error?error.message:'请重试';

export function ChatPane({state,login}:{state:AccountState;login:()=>void}){
  const key=state.user?'user/'+state.user.id+'/chat:v1':'';
  const [messages,setMessages]=useState<Message[]>([]),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
  const end=useRef<HTMLDivElement>(null);
  // App stores require a way to report AI output. A report files the reply as feedback (kind ai-report) for the administrator.
  const [reported,setReported]=useState<string[]>([]);
  const report=async(content:string)=>{if(!confirm('举报这条回复？它会作为反馈发给开发者。'))return;try{await api('/feedback','POST',{kind:'ai-report',message:('举报夜聊回复：'+content).slice(0,500),idempotencyKey:crypto.randomUUID()});setReported(list=>[...list,content]);}catch(e){setError(message(e));}};
  useEffect(()=>{if(!key)return;let active=true;setLoaded(false);void getLocal<Message[]>(key,[]).then(value=>{if(active){setMessages(value);setLoaded(true);}});return()=>{active=false;};},[key]);
  useEffect(()=>{end.current?.scrollIntoView({block:'end'});},[messages,busy]);
  if(!state.user)return <div className="quiet-form">
    <p className="quiet-text center">睡不着的时候，可以在这里说几句。登录后才能使用。</p>
    <button className="btn mint full" onClick={login}>去登录</button>
  </div>;
  const save=(next:Message[])=>{const kept=next.slice(-KEEP);setMessages(kept);void setLocal(key,kept);};
  const length=Array.from(draft.trim()).length;
  const send=async(event:React.FormEvent)=>{
    event.preventDefault();if(busy||!length||length>MAX_CHARS)return;
    const next=[...messages,{role:'user' as const,content:draft.trim()}];save(next);setDraft('');setBusy(true);setError('');
    try{const result=await api<{reply:string}>('/chat','POST',{messages:next.slice(-KEEP)},{},50000);save([...next,{role:'assistant',content:result.reply}]);}
    catch(e){setError(message(e));}finally{setBusy(false);}
  };
  // A failed turn leaves the user's words in place; "retry" sends the same history again.
  const retry=async()=>{setBusy(true);setError('');try{const result=await api<{reply:string}>('/chat','POST',{messages:messages.slice(-KEEP)},{},50000);save([...messages,{role:'assistant',content:result.reply}]);}catch(e){setError(message(e));}finally{setBusy(false);}};
  const last=messages[messages.length-1];
  return <div className="chat-pane">
    <div className="chat-log" aria-live="polite">
      {!messages.length&&loaded&&<div className="chat-hello"><img className="chat-avatar big" src={avatar} alt="沐离"/><p className="quiet-text center">我是沐离。睡不着的话，跟我说几句吧，说完记得放下手机。</p></div>}
      {messages.map((m,i)=>m.role==='assistant'
        ?<div key={i} className="chat-row"><img className="chat-avatar" src={avatar} alt=""/><p className="chat-msg assistant">{m.content}</p>{reported.includes(m.content)?<span className="chat-report done">已举报</span>:<button className="chat-report" aria-label="举报这条回复" onClick={()=>void report(m.content)}>举报</button>}</div>
        :<p key={i} className="chat-msg user">{m.content}</p>)}
      {busy&&<div className="chat-row"><img className="chat-avatar" src={avatar} alt=""/><p className="chat-msg assistant pending" role="status">……</p></div>}
      {error&&<p className="quiet-error" role="status">{error}{last?.role==='user'&&<button className="chat-retry" onClick={()=>void retry()}>重试</button>}</p>}
      <div ref={end}/>
    </div>
    <form className="chat-input" onSubmit={e=>void send(e)}>
      <textarea className="field" aria-label="想说的话" placeholder="想说什么" rows={2} value={draft} disabled={!loaded} onChange={e=>setDraft(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send(e);}}}/>
      <button className="btn mint sm" type="submit" disabled={busy||!loaded||!length||length>MAX_CHARS}>发送</button>
    </form>
    {length>MAX_CHARS&&<p className="quiet-error">最多 {MAX_CHARS} 字，现在 {length} 字</p>}
    <p className="chat-foot">回复由 AI 生成，可能不准确，不能代替医生。{messages.length>0&&!busy&&<button className="chat-clear" onClick={()=>save([])}>清空</button>}</p>
  </div>;
}
