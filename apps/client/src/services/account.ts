import type {Layer} from '@sleep/contracts';
import {getLocal,setLocal} from '../storage/local';
import {api,RequestError,setCsrf,setSessionToken} from './api';
export type AccountUser={id:string;username:string;role:'user'|'admin'};
export type SavedCombo={id:string;name:string;layers:Layer[]};
export type LocalData={favorites:string[];combos:SavedCombo[];preferences:string[]};
export type CloudSnapshot={preferences:{revision:number;values:string[]};favorites:{contentId:string;version:number;deleted:boolean}[];combos:(SavedCombo&{version:number;deleted:boolean})[];conflicts?:{originalId:string;copyId:string}[]};
export type QuotaState={day:string;baseAvailable:number;extraAvailable:number;reserved:number;grants:{id:string;available:number;expiresAt:string}[]};
export type AccountState={user:AccountUser|null;quota:QuotaState|null;syncing:boolean;error:string|null};
const live=(snapshot:CloudSnapshot):LocalData=>({favorites:snapshot.favorites.filter(x=>!x.deleted).map(x=>x.contentId),combos:snapshot.combos.filter(x=>!x.deleted).map(({id,name,layers})=>({id,name,layers})),preferences:snapshot.preferences.values});
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export class AccountController{
  private state:AccountState={user:null,quota:null,syncing:false,error:null};private cloud:CloudSnapshot|null=null;
  private listener=new Set<(state:AccountState)=>void>();private dataListener:((data:LocalData)=>void)|null=null;
  private queue:Promise<unknown>=Promise.resolve();private localVersion=0;
  get user(){return this.state.user;}
  private get prefix(){return this.user?'user/'+this.user.id:'anonymous';}
  subscribe(listener:(state:AccountState)=>void){this.listener.add(listener);listener({...this.state});return()=>{this.listener.delete(listener);};}
  onData(listener:(data:LocalData)=>void){this.dataListener=listener;return()=>{this.dataListener=null;};}
  private emit(){for(const callback of this.listener)callback({...this.state});}
  private async read(prefix=this.prefix):Promise<LocalData>{const [favorites,combos,preferences]=await Promise.all([getLocal<string[]>(prefix+'/favorites',[]),getLocal<SavedCombo[]>(prefix+'/combos',[]),getLocal<string[]>(prefix+'/preferences',[])]);return {favorites,combos,preferences};}
  private async write(data:LocalData,prefix=this.prefix){await Promise.all([setLocal(prefix+'/favorites',data.favorites),setLocal(prefix+'/combos',data.combos),setLocal(prefix+'/preferences',data.preferences)]);}
  private async adopt(snapshot:CloudSnapshot){this.cloud=snapshot;const data=live(snapshot);await this.write(data);await setLocal(this.prefix+'/cloud',snapshot);await setLocal(this.prefix+'/dirty',false);this.dataListener?.(data);}
  async refresh(){if(!this.user)return;this.state.quota=await api<QuotaState>('/quota');this.emit();}
  async restore(){const session=await api<{user:AccountUser|null;csrfToken?:string}>('/me');if(!session.user){await setSessionToken('');return;}this.state.user=session.user;setCsrf(session.csrfToken??'');this.emit();this.dataListener?.(await this.read());const dirty=await getLocal(this.prefix+'/dirty',false);this.cloud=await getLocal<CloudSnapshot|null>(this.prefix+'/cloud',null);if(dirty)await this.sync();else await this.adopt(await api<CloudSnapshot>('/sync'));await this.refresh();}
  async authenticate(mode:'login'|'register',username:string,password:string){
    const result=await api<{user:AccountUser;csrfToken:string;sessionToken?:string}>('/auth/'+mode,'POST',{username,password});
    if(result.sessionToken)await setSessionToken(result.sessionToken);
    this.state.user=result.user;setCsrf(result.csrfToken);this.emit();
    const alreadyImported=await getLocal(this.prefix+'/anonymous-imported',false),dirty=await getLocal(this.prefix+'/dirty',false);
    const anonymous=alreadyImported?{favorites:[],combos:[],preferences:[]}:await this.read('anonymous'),cached=dirty?await this.read():{favorites:[],combos:[],preferences:[]};
    const merged:LocalData={favorites:[...new Set([...anonymous.favorites,...cached.favorites])],combos:[...cached.combos,...anonymous.combos.filter(c=>!cached.combos.some(x=>x.id===c.id))],preferences:cached.preferences.length?cached.preferences:anonymous.preferences};
    await this.write(merged);this.dataListener?.(merged);
    const draft=await getLocal('anonymous/feedback-draft',null);if(draft&&!await getLocal(this.prefix+'/feedback-draft',null))await setLocal(this.prefix+'/feedback-draft',draft);
    try{const snapshot=await api<CloudSnapshot>('/sync','POST',{mode:'merge',favorites:merged.favorites.map(contentId=>({contentId})),combos:merged.combos,preferences:merged.preferences});await this.adopt(snapshot);await setLocal(this.prefix+'/anonymous-imported',true);this.state.error=null;}
    catch{await setLocal(this.prefix+'/dirty',true);this.state.error='同步失败，本机内容已保留';this.emit();}
    await this.refresh().catch(()=>{this.state.error='额度暂时无法加载';this.emit();});return result;
  }
  /** Deletes the account on the server (the password is asked again), then forgets it here as logout does. */
  async deleteAccount(password:string){await this.queue.catch(()=>{});await api('/account/delete','POST',{password});await setSessionToken('');setCsrf('');this.state={user:null,quota:null,syncing:false,error:null};this.cloud=null;this.emit();this.dataListener?.(await this.read('anonymous'));}
  async logout(){await this.queue.catch(()=>{});try{await api('/auth/logout','POST',{});}finally{await setSessionToken('');}setCsrf('');this.state={user:null,quota:null,syncing:false,error:null};this.cloud=null;this.emit();this.dataListener?.(await this.read('anonymous'));}
  async persist(field:keyof LocalData,value:LocalData[keyof LocalData]){const prefix=this.prefix;this.localVersion++;await setLocal(prefix+'/'+field,value);if(this.user&&this.prefix===prefix){await setLocal(prefix+'/dirty',true);await this.sync();}}
  async sync(){if(!this.user)return;const owner=this.user.id;const next=this.queue.catch(()=>{}).then(async()=>{if(this.user?.id!==owner)return;this.state.syncing=true;this.emit();const version=this.localVersion;
      try{const data=await this.read();if(!this.cloud){const snapshot=await api<CloudSnapshot>('/sync','POST',{mode:'merge',favorites:data.favorites.map(contentId=>({contentId})),combos:data.combos,preferences:data.preferences});this.cloud=snapshot;await setLocal(this.prefix+'/cloud',snapshot);if(this.localVersion===version)await this.adopt(snapshot);return;}const old=this.cloud;
        const favorites=[...new Set([...data.favorites,...old.favorites.filter(x=>!x.deleted).map(x=>x.contentId)])].flatMap(contentId=>{const before=old.favorites.find(x=>x.contentId===contentId),deleted=!data.favorites.includes(contentId);return (!before||before.deleted!==deleted)?[{contentId,version:before?.version??0,deleted}]:[];});
        const combos=[...new Set([...data.combos.map(x=>x.id),...old.combos.filter(x=>!x.deleted).map(x=>x.id)])].flatMap(id=>{const before=old.combos.find(x=>x.id===id),after=data.combos.find(x=>x.id===id);if(after){return !before||before.deleted||!equal({name:before.name,layers:before.layers},{name:after.name,layers:after.layers})?[{...after,version:before?.version??0}]:[];}return before&&!before.deleted?[{id,name:before.name,layers:before.layers,version:before.version,deleted:true}]:[];});
        const prefs=equal(data.preferences,old.preferences.values)?undefined:{values:data.preferences,version:old.preferences.revision};
        let snapshot:CloudSnapshot;
        try{snapshot=await api<CloudSnapshot>('/sync','POST',{mode:'update',favorites,combos,...(prefs?{preferencesUpdate:prefs}:{})});}
        catch(error){if(!(error instanceof RequestError)||error.code!=='VERSION_CONFLICT')throw error;await setLocal(this.prefix+'/conflict-copy',data);snapshot=await api<CloudSnapshot>('/sync','POST',{mode:'merge',favorites:data.favorites.map(contentId=>({contentId})),combos:data.combos,preferences:data.preferences});this.state.error='同步冲突，已保留副本';}
        this.cloud=snapshot;await setLocal(this.prefix+'/cloud',snapshot);if(this.localVersion===version)await this.adopt(snapshot);
      }catch(error){this.state.error='同步失败，本机内容已保留';throw error;}finally{this.state.syncing=false;this.emit();}
    });this.queue=next;await next;
  }
}
