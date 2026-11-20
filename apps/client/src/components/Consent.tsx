import React,{useState} from 'react';
import {getLocal,setLocal} from '../storage/local';

// Shown once before anything else runs: no account, sync, update check or recommendation request is made until the user agrees
// (Chinese app stores test for this). A new policy date asks again.
const POLICY='2026-11-20',key='consent:'+POLICY;
const site=((import.meta.env.VITE_API_BASE as string|undefined)??'').replace(/\/+$/,'');
export const policyUrl=site+'/privacy',termsUrl=site+'/terms';
export const consentGiven=()=>getLocal<boolean>(key,false).catch(()=>false);

export function Consent({onAgree}:{onAgree:()=>void}){
  const [declined,setDeclined]=useState(false);
  const agree=()=>{void setLocal(key,true).catch(()=>{});onAgree();};
  return <div className="consent" role="dialog" aria-modal="true" aria-labelledby="consent-title">
    <div className="consent-card">
      <h1 id="consent-title">欢迎使用眠屿</h1>
      <p>不登录也能使用全部收听功能。登录后，我们会保存你的用户名和加密后的密码，用来同步收藏和偏好；你使用夜聊时，消息会转给 AI 模型生成回复。我们不收集手机号、位置和设备标识，没有广告。</p>
      <p>请阅读 <a href={policyUrl} target="_blank" rel="noopener">《隐私政策》</a> 和 <a href={termsUrl} target="_blank" rel="noopener">《用户协议》</a>，同意后开始使用。</p>
      {declined&&<p className="consent-note" role="status">不同意的话无法使用眠屿，你可以直接关闭 App。改变主意时点“同意”。</p>}
      <button className="btn mint full" onClick={agree}>同意并开始</button>
      <button className="btn ghost full" onClick={()=>setDeclined(true)}>不同意</button>
    </div>
  </div>;
}
