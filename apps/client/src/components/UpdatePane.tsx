import React,{useEffect,useState} from 'react';
import {downloadAndInstall,findUpdate,type FoundUpdate} from '../services/update';

export function UpdatePane({found,onFound}:{found:FoundUpdate|null;onFound:(next:FoundUpdate|null)=>void}){
  const [checking,setChecking]=useState(true),[percent,setPercent]=useState<number|null>(null),[message,setMessage]=useState('');
  useEffect(()=>{let live=true;findUpdate(true).then(next=>{if(live)onFound(next);}).catch(()=>{if(live)setMessage('暂时连不上更新服务，请稍后再试。');}).finally(()=>{if(live)setChecking(false);});return()=>{live=false;};},[]);
  const install=async()=>{if(!found)return;setMessage('');setPercent(0);try{const started=await downloadAndInstall(found.release,setPercent);setMessage(started?'':'请在刚打开的设置里允许“安装未知应用”，回到这里再点一次。');}catch(error){setMessage(error instanceof Error?error.message:'更新失败，请重试。');}finally{setPercent(null);}};
  return <div className="update-sheet">
    {found?<>
      <p>{found.level==='required'?`当前版本已停止支持，请更新到 ${found.release.versionName}。`:`新版本 ${found.release.versionName} 可以更新。`}</p>
      {found.release.notes&&<p>{found.release.notes}</p>}
      <button className="btn mint full" disabled={percent!==null} onClick={()=>void install()}>{percent!==null?`正在下载 ${percent}%`:`下载并安装 · ${(found.release.bytes/1048576).toFixed(1)} MB`}</button>
    </>:<p role="status">{checking?'正在检查…':message?'':`已是最新版本 ${import.meta.env.VITE_APP_VERSION}`}</p>}
    {message&&<p role="alert">{message}</p>}
  </div>;
}
