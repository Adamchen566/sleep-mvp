let csrfToken='';
export function setCsrf(value:string){csrfToken=value;}
export class RequestError extends Error{
  status:number;code:string;details:unknown;
  constructor(status:number,body:{code?:string;message?:string;details?:unknown}){super(body.message??'服务暂不可用');this.status=status;this.code=body.code??'REQUEST_FAILED';this.details=body.details;}
}
export async function api<T>(path:string,method='GET',body?:unknown,extra:Record<string,string>={}):Promise<T>{
  const response=await fetch('/v1'+path,{method,credentials:'include',headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(csrfToken?{'X-CSRF-Token':csrfToken}:{}),...extra},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(12000)});
  const result=await response.json().catch(()=>({message:'服务暂不可用'}));if(!response.ok)throw new RequestError(response.status,result);return result as T;
}
