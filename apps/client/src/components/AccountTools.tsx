import React,{useEffect,useState} from 'react';
import {api} from '../services/api';
import {getLocal,setLocal} from '../storage/local';
import type {AccountController,AccountState} from '../services/account';

type Feedback={id:string;kind:string;message:string;state:string;reply:string|null;result:{grantCount:number;expiresAt:string|null}|null};
type Receipt={id:string;receipt:string};
const message=(error:unknown)=>error instanceof Error?error.message:'请重试';

export function AccountPane({account,state,admin}:{account:AccountController;state:AccountState;admin:()=>void}){
  // No recovery codes and no password change: phone verification will replace them later. Until then a forgotten password
  // is reset by an administrator (tools/admin.mjs reset-password) after the user asks through 使用反馈.
  const [mode,setMode]=useState<'login'|'register'>('login'),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const work=async(fn:()=>Promise<unknown>)=>{setError('');setBusy(true);try{await fn();}catch(e){setError(message(e));}finally{setBusy(false);}};
  const submit=(event:React.FormEvent)=>{event.preventDefault();void work(async()=>{await account.authenticate(mode,username,password);setPassword('');});};
  const [deleting,setDeleting]=useState(false);
  const remove=(event:React.FormEvent)=>{event.preventDefault();void work(async()=>{await account.deleteAccount(password);setPassword('');setDeleting(false);});};
  return <div className="quiet-form">
    {state.user?<>
      <p className="quiet-text">已登录：{state.user.username}{state.syncing?'，正在同步':''}</p>
      <button className="quiet-row" disabled={busy||state.syncing} onClick={()=>void work(async()=>{await account.sync();await account.refresh();})}>立即同步</button>
      {state.user.role==='admin'&&<button className="quiet-row" onClick={admin}>处理反馈</button>}
      <button className="quiet-row" disabled={busy} onClick={()=>void work(()=>account.logout())}>退出登录</button>
      {deleting?<form onSubmit={remove} className="quiet-form">
        <p className="quiet-text">注销后，账号和它的收藏、组合、偏好、反馈会立即删除，无法恢复。手机上的收听记录不受影响。</p>
        <input type="password" className="field" aria-label="密码" autoComplete="current-password" placeholder="输入密码确认" required value={password} onChange={e=>setPassword(e.target.value)}/>
        <button className="btn coral full" type="submit" disabled={busy}>{busy?'正在注销…':'永久注销账号'}</button>
        <button className="btn ghost full" type="button" disabled={busy} onClick={()=>{setDeleting(false);setPassword('');}}>取消</button>
      </form>:<button className="quiet-row" disabled={busy} onClick={()=>{setDeleting(true);setError('');}}>注销账号</button>}
    </>:<>
      <p className="quiet-text">登录后，换手机也能接着用收藏和偏好。不登录也能正常收听。</p>
      <div className="quiet-tabs">{([['login','登录'],['register','注册']] as const).map(([value,label])=><button key={value} className={mode===value?'on':''} aria-pressed={mode===value} disabled={busy} onClick={()=>{setMode(value);setError('');}}>{label}</button>)}</div>
      <form onSubmit={submit} className="quiet-form">
        <input className="field" aria-label="用户名" autoComplete="username" placeholder="用户名" value={username} maxLength={32} required onChange={e=>setUsername(e.target.value)}/>
        <input type="password" className="field" aria-label="密码" autoComplete={mode==='login'?'current-password':'new-password'} placeholder="密码" required value={password} onChange={e=>setPassword(e.target.value)}/>
        <button className="btn mint full" type="submit" disabled={busy}>{busy?'正在提交…':mode==='register'?'注册':'登录'}</button>
      </form>
      <p className="quiet-text">忘记密码的话，在“使用反馈”里告诉我们用户名，会人工帮你重置。以后会改成手机号验证。</p>
    </>}
    {(error||state.error)&&<p className="quiet-error" role="status">{error||state.error}</p>}
  </div>;
}

/** One box and one button. The draft survives closing the sheet; a send that failed is retried with the same key, so it is never filed twice. */
export function FeedbackPane({state}:{state:AccountState}){
  const prefix=state.user?'user/'+state.user.id:'anonymous';
  const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[sent,setSent]=useState(false),[loaded,setLoaded]=useState(false);
  useEffect(()=>{let active=true;void getLocal<{message:string}|null>(prefix+'/feedback-draft',null).then(value=>{if(active){if(value)setDraft(value.message);setLoaded(true);}});return()=>{active=false;};},[prefix]);
  useEffect(()=>{if(loaded)void setLocal(prefix+'/feedback-draft',{kind:'suggestion',message:draft});},[draft,loaded,prefix]);
  const length=Array.from(draft.trim()).length;
  const submit=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{
    const payload={kind:'suggestion',message:draft.trim()};
    let pending=await getLocal<{kind:string;message:string;idempotencyKey:string;receipt:string}|null>(prefix+'/feedback-pending',null);
    if(!pending||pending.message!==payload.message){pending={...payload,idempotencyKey:crypto.randomUUID(),receipt:crypto.randomUUID()+crypto.randomUUID()};await setLocal(prefix+'/feedback-pending',pending);}
    const result=await api<Feedback>('/feedback','POST',pending);
    if(!state.user){const receipts=await getLocal<Receipt[]>('anonymous/feedback-receipts',[]);if(!receipts.some(r=>r.id===result.id))await setLocal('anonymous/feedback-receipts',[...receipts,{id:result.id,receipt:pending.receipt}]);}
    await setLocal(prefix+'/feedback-pending',null);setDraft('');setSent(true);
  }catch(e){setError(message(e));}finally{setBusy(false);}};
  return <form className="quiet-form" onSubmit={e=>void submit(e)}>
    <textarea className="field" aria-label="反馈内容" placeholder="想说什么都可以" required rows={5} value={draft} onChange={e=>{setDraft(e.target.value);setSent(false);}}/>
    {length>500&&<p className="quiet-error">最多 500 字，现在 {length} 字</p>}
    <button className="btn mint full" type="submit" disabled={busy||!loaded||!length||length>500}>{busy?'正在发送…':'发送'}</button>
    {sent&&<p className="quiet-text center" role="status">收到了，谢谢。</p>}
    {error&&<p className="quiet-error" role="status">{error}</p>}
  </form>;
}

export function AdminPane(){
  const [items,setItems]=useState<Feedback[]>([]),[selected,setSelected]=useState(''),[reply,setReply]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const refresh=async()=>setItems((await api<{items:Feedback[]}>('/admin/feedback')).items);
  useEffect(()=>{void refresh().catch(e=>setError(message(e)));},[]);
  const submit=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{await api('/admin/feedback/'+selected+'/resolve','POST',{reply,grantCount:0});setSelected('');setReply('');await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}};
  return <div className="quiet-form">
    {items.map(row=><button className="quiet-card" disabled={busy||row.state==='resolved'} key={row.id} aria-pressed={selected===row.id} onClick={()=>{setSelected(row.id);setReply('');}}><span>{row.state==='resolved'?'已回复':'待回复'}</span><p>{row.message}</p>{row.reply&&<p className="quiet-reply">{row.reply}</p>}</button>)}
    {!items.length&&<p className="quiet-text center">没有反馈</p>}
    {selected&&<form className="quiet-form" onSubmit={e=>void submit(e)}><textarea aria-label="回复内容" className="field" value={reply} onChange={e=>setReply(e.target.value)} required rows={3}/><button className="btn mint full" type="submit" disabled={busy||Array.from(reply).length>500}>回复</button></form>}
    {error&&<p role="status" className="quiet-error">{error}</p>}
  </div>;
}
