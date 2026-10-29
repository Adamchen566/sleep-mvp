import React,{useEffect,useState} from 'react';
import {Icon} from './Visuals';
import {api} from '../services/api';
import {getLocal,setLocal} from '../storage/local';
import type {AccountController,AccountState} from '../services/account';

type Feedback={id:string;kind:string;message:string;state:string;reply:string|null;result:{grantCount:number;expiresAt:string|null}|null};
type Receipt={id:string;receipt:string};
type RatingSummary={days:number;total:number;counts:{fast:number;ok:number;none:number}};
const message=(error:unknown)=>error instanceof Error?error.message:'请重试';
function Action({label,icon,onClick,disabled=false}:{label:string;icon:string;onClick?:()=>void;disabled?:boolean}){return <button type={onClick?'button':'submit'} className="bubble-button has-text" aria-label={label} disabled={disabled} onClick={onClick}><Icon name={icon}/><span aria-hidden="true">{label}</span></button>;}

export function AccountPane({account,state,feedback,admin}:{account:AccountController;state:AccountState;feedback:()=>void;admin:()=>void}){
  const [mode,setMode]=useState<'login'|'register'|'recover'>('login'),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[code,setCode]=useState(''),[savedCode,setSavedCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const work=async(fn:()=>Promise<unknown>)=>{setError('');setBusy(true);try{await fn();}catch(e){setError(message(e));}finally{setBusy(false);}};
  const submit=(event:React.FormEvent)=>{event.preventDefault();void work(async()=>{if(mode==='recover'){const result=await account.recover(username,code,password) as {recoveryCode?:string};setSavedCode(result.recoveryCode??'');setMode('login');setPassword('');setCode('');setError('密码已更新，请登录');return;}const result=await account.authenticate(mode,username,password);setSavedCode(result.recoveryCode??'');setPassword('');});};
  return <div className="account-tools">
    {savedCode&&<div className="recovery-card"><label htmlFor="new-recovery-code">恢复码 · 请妥善保存</label><input id="new-recovery-code" aria-label="新恢复码" className="name-input" readOnly value={savedCode} onFocus={e=>e.currentTarget.select()}/><p>关闭面板后不再显示。重置密码时需要它。</p></div>}
    {state.user?<><p className="account-name">{state.user.username}</p><p className="quota-value" aria-label="可用生成次数">{state.quota?`${state.quota.baseAvailable+state.quota.extraAvailable} 次`:'—'}</p>{state.quota&&<p className="muted">每日 {state.quota.baseAvailable} · 额外 {state.quota.extraAvailable}{state.quota.reserved?` · 处理中 ${state.quota.reserved}`:''}</p>}
      <div className="sheet-actions"><Action label="同步收藏" icon="cloud" disabled={busy||state.syncing} onClick={()=>void work(async()=>{await account.sync();await account.refresh();})}/><button className="filter-pill" onClick={feedback}>申请次数</button>{state.user.role==='admin'&&<button className="filter-pill" onClick={admin}>处理反馈</button>}<button className="filter-pill" disabled={busy} onClick={()=>void work(async()=>{await account.logout();setSavedCode('');})}>退出</button></div>
    </>:<><div className="filter-row">{([['login','登录'],['register','注册'],['recover','找回']] as const).map(([value,label])=><button key={value} className={'filter-pill'+(mode===value?' selected':'')} disabled={busy} onClick={()=>{setMode(value);setError('');}}>{label}</button>)}</div>
      <form onSubmit={submit} className="tool-form"><input className="name-input" aria-label="用户名" autoComplete="username" placeholder="用户名" value={username} maxLength={32} required onChange={e=>setUsername(e.target.value)}/>{mode==='recover'&&<input className="name-input" aria-label="恢复码" placeholder="恢复码" autoComplete="off" required value={code} onChange={e=>setCode(e.target.value)}/>}
        <input type="password" className="name-input" aria-label={mode==='recover'?'新密码':'密码'} autoComplete={mode==='login'?'current-password':'new-password'} placeholder={mode==='recover'?'新密码':'密码'} required value={password} onChange={e=>setPassword(e.target.value)}/><div className="sheet-actions"><Action label={busy?'正在提交':mode==='register'?'创建账号':mode==='recover'?'重置密码':'登录账号'} icon="check" disabled={busy}/></div></form></>}
    {(error||state.error)&&<p className="tool-error" role="status">{error||state.error}</p>}
  </div>;
}

export function FeedbackPane({account,state,login,initialKind}:{account:AccountController;state:AccountState;login:()=>void;initialKind?:string}){
  const prefix=state.user?'user/'+state.user.id:'anonymous';
  const [kind,setKind]=useState(initialKind??'suggestion'),[draft,setDraft]=useState(''),[items,setItems]=useState<Feedback[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[loaded,setLoaded]=useState(false);
  const refresh=async()=>{if(state.user){setItems((await api<{items:Feedback[]}>('/feedback')).items);return;}const receipts=await getLocal<Receipt[]>('anonymous/feedback-receipts',[]);const results=await Promise.all(receipts.map(async r=>api<Feedback>('/feedback/'+r.id,'GET',undefined,{'x-feedback-receipt':r.receipt})));setItems(results.reverse());};
  useEffect(()=>{let active=true;void getLocal<{kind:string;message:string}|null>(prefix+'/feedback-draft',null).then(value=>{if(active){if(value){setKind(initialKind??value.kind);setDraft(value.message);}setLoaded(true);}});void refresh().catch(e=>{if(active)setError(message(e));});return()=>{active=false;};},[prefix]);
  useEffect(()=>{if(loaded)void setLocal(prefix+'/feedback-draft',{kind,message:draft});},[draft,kind,loaded,prefix]);
  const submit=async(event:React.FormEvent)=>{event.preventDefault();if(kind==='quota'&&!state.user){login();return;}setBusy(true);setError('');try{
    const payload={kind,message:draft.trim()};
    let pending=await getLocal<{kind:string;message:string;idempotencyKey:string;receipt:string}|null>(prefix+'/feedback-pending',null);
    if(!pending||pending.kind!==payload.kind||pending.message!==payload.message){pending={...payload,idempotencyKey:crypto.randomUUID(),receipt:crypto.randomUUID()+crypto.randomUUID()};await setLocal(prefix+'/feedback-pending',pending);}
    const result=await api<Feedback>('/feedback','POST',pending);
    if(!state.user){const receipts=await getLocal<Receipt[]>('anonymous/feedback-receipts',[]);if(!receipts.some(r=>r.id===result.id))await setLocal('anonymous/feedback-receipts',[...receipts,{id:result.id,receipt:pending.receipt}]);}
    await setLocal(prefix+'/feedback-pending',null);setDraft('');await refresh();
  }catch(e){setError(message(e));}finally{setBusy(false);}};
  return <div className="account-tools"><form onSubmit={e=>void submit(e)} className="tool-form"><div className="filter-row">{[['suggestion','建议'],['question','问题'],['quota','申请次数']].map(([value,label])=><button key={value} type="button" className={'filter-pill'+(kind===value?' selected':'')} onClick={()=>setKind(value)}>{label}</button>)}</div><textarea className="name-input" aria-label="反馈内容" placeholder={kind==='quota'?'需要多少次，用来做什么？':'你的想法'} required value={draft} onChange={e=>setDraft(e.target.value)} rows={3}/><div className="sheet-actions"><span className="muted">{Array.from(draft).length}/500</span><Action label={kind==='quota'&&!state.user?'登录后申请':'发送反馈'} icon="send" disabled={busy||!loaded||!draft.trim()||Array.from(draft.trim()).length>500}/></div></form>
    <div className="feedback-records">{items.map(item=><article key={item.id}><div className="feedback-heading"><span>{item.kind==='quota'?'额度申请':item.kind==='question'?'问题':'建议'}</span><span>{item.state==='resolved'?'已回复':'待处理'}</span></div><p>{item.message}</p>{item.reply&&<p className="feedback-reply">{item.reply}</p>}{!!item.result?.grantCount&&<p className="muted">已增加 {item.result.grantCount} 次 · {new Date(item.result.expiresAt!).toLocaleString('zh-CN')} 到期</p>}</article>)}</div><div className="sheet-actions"><Action label="刷新反馈" icon="cloud" disabled={busy} onClick={()=>{setError('');void refresh().then(()=>account.refresh()).catch(e=>setError(message(e)));}}/></div>{error&&<p className="tool-error" role="status">{error}</p>}
  </div>;
}

export function AdminPane(){
  const [items,setItems]=useState<Feedback[]>([]),[selected,setSelected]=useState(''),[reply,setReply]=useState(''),[count,setCount]=useState('0'),[expiry,setExpiry]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [ratings,setRatings]=useState<RatingSummary|null>(null);
  const refresh=async()=>{setItems((await api<{items:Feedback[]}>('/admin/feedback')).items);setRatings(await api<RatingSummary>('/admin/ratings').catch(()=>null));};
  useEffect(()=>{void refresh().catch(e=>setError(message(e)));},[]);
  const item=items.find(x=>x.id===selected);
  const submit=async(event:React.FormEvent)=>{event.preventDefault();setBusy(true);setError('');try{await api('/admin/feedback/'+selected+'/resolve','POST',{reply,grantCount:Number(count),...(Number(count)>0?{expiresAt:new Date(expiry).toISOString()}:{})});setSelected('');setReply('');setCount('0');setExpiry('');await refresh();}catch(e){setError(message(e));}finally{setBusy(false);}};
  return <div className="account-tools">{ratings&&<p className="admin-ratings">近 {ratings.days} 天次日评价 <b>{ratings.total}</b> 条 · 很快睡着 <b>{ratings.counts.fast}</b> · 还不错 <b>{ratings.counts.ok}</b> · 没帮上 <b>{ratings.counts.none}</b></p>}<div className="feedback-records">{items.map(row=><button className="feedback-admin-row" disabled={busy||row.state==='resolved'} key={row.id} onClick={()=>{setSelected(row.id);setReply('');setCount('0');setExpiry('');}}><span>{row.kind==='quota'?'额度申请':'反馈'} · {row.state==='resolved'?'已处理':'待处理'}</span><p>{row.message}</p></button>)}</div>{item&&<form onSubmit={e=>void submit(e)} className="tool-form"><textarea aria-label="回复内容" className="name-input" value={reply} onChange={e=>setReply(e.target.value)} required rows={2}/>{item.kind==='quota'&&<><label>增加次数<input aria-label="增加次数" className="name-input" type="number" min="0" step="1" required value={count} onChange={e=>setCount(e.target.value)}/></label>{Number(count)>0&&<label>到期时间<input aria-label="到期时间" type="datetime-local" className="name-input" value={expiry} required onChange={e=>setExpiry(e.target.value)}/></label>}</>}<div className="sheet-actions"><Action label="提交处理" icon="check" disabled={busy||Array.from(reply).length>500}/></div></form>}<div className="sheet-actions"><Action label="刷新申请" icon="cloud" disabled={busy} onClick={()=>void refresh().catch(e=>setError(message(e)))}/></div>{error&&<p role="status" className="tool-error">{error}</p>}</div>;
}
