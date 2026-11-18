import {getLocal,setLocal} from '../storage/local';
// Web build: same-origin /v1 with an HttpOnly cookie. Native builds (vite --mode android|ios): absolute VITE_API_BASE with a stored Bearer token,
// because the WebView origin (https://localhost, capacitor://localhost) is cross-site to the server and never receives the SameSite cookie.
const base=(import.meta.env.VITE_API_BASE??'').replace(/\/+$/,''),bearer=!!base;
let csrfToken='',sessionToken:Promise<string>|null=null;
export function setCsrf(value:string){csrfToken=value;}
export async function setSessionToken(value:string){if(!bearer)return;sessionToken=Promise.resolve(value);await setLocal('session-token',value);}
export class RequestError extends Error{
  status:number;code:string;details:unknown;
  constructor(status:number,body:{code?:string;message?:string;details?:unknown}){super(body.message??'服务暂不可用');this.status=status;this.code=body.code??'REQUEST_FAILED';this.details=body.details;}
}
export async function api<T>(path:string,method='GET',body?:unknown,extra:Record<string,string>={},timeoutMs=12000):Promise<T>{
  const token=bearer?await (sessionToken??=getLocal('session-token','')):'';
  const response=await fetch(base+'/v1'+path,{method,credentials:bearer?'omit':'include',headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(bearer?{'X-Session-Transport':'bearer'}:{}),...(token?{Authorization:'Bearer '+token}:{}),...(csrfToken&&!token?{'X-CSRF-Token':csrfToken}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(timeoutMs)});
  const result=await response.json().catch(()=>({message:'服务暂不可用'}));if(!response.ok)throw new RequestError(response.status,result);return result as T;
}
