export type StreamingAsset={element:HTMLAudioElement;source:MediaElementAudioSourceNode};
/** Metadata-only preparation; the browser fetches the long recording as needed. */
export class StreamPool{
  private items=new Map<string,Promise<StreamingAsset>>();
  constructor(private context:()=>AudioContext){}
  prepare(id:string,url:string){
    const cached=this.items.get(id);if(cached)return cached;
    const pending=new Promise<StreamingAsset>((resolve,reject)=>{
      const element=new Audio();element.preload='metadata';element.src=url;
      const timeout=setTimeout(()=>fail(),12000);
      const cleanup=()=>{clearTimeout(timeout);element.removeEventListener('loadedmetadata',ready);element.removeEventListener('error',fail);};
      const fail=()=>{cleanup();element.removeAttribute('src');element.load();reject(new Error('长音频加载失败，请重试。'));};
      const ready=()=>{cleanup();resolve({element,source:this.context().createMediaElementSource(element)});};
      element.addEventListener('loadedmetadata',ready,{once:true});element.addEventListener('error',fail,{once:true});element.load();
    }).catch(error=>{this.items.delete(id);throw error;});this.items.set(id,pending);return pending;
  }
  releaseExcept(ids:Set<string>){for(const [id,pending] of this.items){if(ids.has(id))continue;this.items.delete(id);void pending.then(({element,source})=>{element.onended=null;element.onerror=null;element.pause();source.disconnect();element.removeAttribute('src');element.load();}).catch(()=>{});}}
}
