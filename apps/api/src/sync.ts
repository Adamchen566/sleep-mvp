import {randomUUID} from 'node:crypto';
import {atomic,type SleepDatabase} from './db.ts';
import {ApiError,requireValue,record,text} from './errors.ts';
import {digest} from './auth.ts';
type Favorite={content_id:string;revision:number;deleted:number};
type Combo={id:string;name:string;layers_json:string;revision:number;deleted:number};
export function syncService(db:SleepDatabase,validIds:Set<string>){
  const layerList=(value:unknown)=>{requireValue(Array.isArray(value)&&value.length>0&&value.length<=12,'组合需1—12种声音');const items=value.map(item=>{const row=record(item);requireValue(typeof row.contentId==='string'&&validIds.has(row.contentId),'声音不可用');requireValue(typeof row.gain==='number'&&Number.isFinite(row.gain)&&row.gain>=0&&row.gain<=1,'音量无效');return {contentId:row.contentId,gain:row.gain,loop:row.loop!==false};});requireValue(new Set(items.map(x=>x.contentId)).size===items.length,'组合中有重复声音');return items;};
  const prefs=(owner:string)=>{const row=db.prepare('SELECT revision,json FROM preferences WHERE owner_id=?').get(owner) as {revision:number;json:string}|undefined;return row?{revision:row.revision,values:JSON.parse(row.json) as string[]}:{revision:0,values:[] as string[]};};
  const snapshot=(owner:string)=>({preferences:prefs(owner),favorites:(db.prepare('SELECT * FROM favorites WHERE owner_id=?').all(owner) as Favorite[]).map(row=>({contentId:row.content_id,version:row.revision,deleted:!!row.deleted})),combos:(db.prepare('SELECT * FROM combos WHERE owner_id=?').all(owner) as Combo[]).map(row=>({id:row.id,name:row.name,layers:JSON.parse(row.layers_json),version:row.revision,deleted:!!row.deleted}))});
  return {
    snapshot,
    preferences(owner:string,input:{values:unknown;version:unknown}){requireValue(Array.isArray(input.values)&&input.values.length<=30&&input.values.every(x=>typeof x==='string'&&Array.from(x).length<=60),'偏好格式无效');return atomic(db,()=>{const old=prefs(owner);if(input.version!==old.revision)throw new ApiError(409,'VERSION_CONFLICT','已保留本机修改',false,{current:old});db.prepare('INSERT INTO preferences VALUES(?,?,?) ON CONFLICT(owner_id) DO UPDATE SET revision=excluded.revision,json=excluded.json').run(owner,old.revision+1,JSON.stringify(input.values));return prefs(owner);});},
    merge(owner:string,input:Record<string,unknown>){
      requireValue(input.mode==='merge'||input.mode==='update','同步方式无效');const merging=input.mode==='merge';
      const rawFavorites=input.favorites??[],rawCombos=input.combos??[];requireValue(Array.isArray(rawFavorites)&&rawFavorites.length<=500&&Array.isArray(rawCombos)&&rawCombos.length<=200,'同步条目过多');
      const favorites=rawFavorites.map(value=>{const row=record(value);requireValue(typeof row.contentId==='string'&&validIds.has(row.contentId),'收藏声音不可用');requireValue(merging||Number.isSafeInteger(row.version),'收藏版本无效');return {contentId:row.contentId,deleted:row.deleted===true,version:row.version};});
      const combos=rawCombos.map(value=>{const row=record(value);return {id:text(row.id,1,100,'组合标识'),name:text(row.name,1,30,'组合名称'),layers:layerList(row.layers),version:row.version,deleted:row.deleted===true};});
      return atomic(db,()=>{const conflicts:unknown[]=[];
        for(const row of favorites){const old=db.prepare('SELECT * FROM favorites WHERE owner_id=? AND content_id=?').get(owner,row.contentId) as Favorite|undefined;
          if(merging){if(!row.deleted)db.prepare('INSERT INTO favorites VALUES(?,?,1,0) ON CONFLICT(owner_id,content_id) DO UPDATE SET deleted=0,revision=revision+1 WHERE deleted=1').run(owner,row.contentId);}
          else{if(row.version!==(old?.revision??0))throw new ApiError(409,'VERSION_CONFLICT','已保留本机修改',false,{current:snapshot(owner)});db.prepare('INSERT INTO favorites VALUES(?,?,1,?) ON CONFLICT(owner_id,content_id) DO UPDATE SET revision=revision+1,deleted=excluded.deleted').run(owner,row.contentId,row.deleted?1:0);}}
        for(const row of combos){const old=db.prepare('SELECT * FROM combos WHERE owner_id=? AND id=?').get(owner,row.id) as Combo|undefined;const json=JSON.stringify(row.layers);
          if(merging&&row.deleted)continue;
          if(merging&&old){if(!old.deleted&&old.name===row.name&&old.layers_json===json)continue;const copy='copy-'+digest(owner+':'+row.id+':'+row.name+':'+json).slice(0,32);db.prepare('INSERT OR IGNORE INTO combos VALUES(?,?,?,?,1,0)').run(owner,copy,row.name,json);conflicts.push({originalId:row.id,copyId:copy});continue;}
          if(!merging&&row.version!==(old?.revision??0))throw new ApiError(409,'VERSION_CONFLICT','已保留本机修改',false,{current:snapshot(owner)});
          db.prepare('INSERT INTO combos VALUES(?,?,?,?,1,?) ON CONFLICT(owner_id,id) DO UPDATE SET name=excluded.name,layers_json=excluded.layers_json,revision=revision+1,deleted=excluded.deleted').run(owner,row.id,row.name,json,row.deleted?1:0);}
        if(merging&&Array.isArray(input.preferences)&&input.preferences.length<=30&&input.preferences.every(x=>typeof x==='string'&&Array.from(x).length<=60)&&prefs(owner).revision===0)db.prepare('INSERT INTO preferences VALUES(?,1,?)').run(owner,JSON.stringify(input.preferences));
        if(!merging&&input.preferencesUpdate){const update=record(input.preferencesUpdate);requireValue(Array.isArray(update.values)&&update.values.length<=30&&update.values.every(x=>typeof x==='string'&&Array.from(x).length<=60),'偏好格式无效');const old=prefs(owner);if(update.version!==old.revision)throw new ApiError(409,'VERSION_CONFLICT','已保留本机修改',false,{current:snapshot(owner)});db.prepare('INSERT INTO preferences VALUES(?,?,?) ON CONFLICT(owner_id) DO UPDATE SET revision=excluded.revision,json=excluded.json').run(owner,old.revision+1,JSON.stringify(update.values));}
        return {...snapshot(owner),conflicts};
      });
    },
  };
}
