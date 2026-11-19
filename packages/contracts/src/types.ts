export type ContentKind='nature'|'noise'|'asmr'|'knowledge'|'fiction'|'interview';
export type PlaybackStatus='idle'|'loading'|'playing'|'paused'|'ended'|'error';
export type Trigger='manual'|'auto';
export type Layer={contentId:string;gain:number;loop:boolean;paused?:boolean};
export type Content={id:string;title:string;subtitle:string;kind:ContentKind;tags:string[];assetUrl:string;durationMs:number;loop:boolean;color:string;symbol:string;source:string;category?:string;sourceUrl?:string|null;licenseUrl?:string|null;licenseName?:string;sha256?:string;sourceSha256?:string;packaged?:boolean;bytes?:number;approval?:unknown;qualityNotes?:string;manualOnly?:boolean;subject?:string;stimulation?:number};
export type PlaybackSnapshot={status:PlaybackStatus;revision:number;layers:Layer[];remainingMs:number;durationMs:number;previewing:boolean;error:string|null;progress?:number|null};
export interface AudioEngine {
  unlock?():Promise<void>;
  switchTo(layers:Layer[],trigger:Trigger):Promise<PlaybackSnapshot>;
  pause():Promise<void>;resume():Promise<void>;stop():Promise<void>;
  setGain(contentId:string,gain:number):Promise<void>;setPaused(contentId:string,paused:boolean):Promise<void>;setTimer(minutes:number):Promise<void>;
  preview(assetId:string):Promise<void>;snapshot():Promise<PlaybackSnapshot>;
  subscribe(listener:(snapshot:PlaybackSnapshot)=>void):()=>void;
}
