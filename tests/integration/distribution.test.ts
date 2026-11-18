import {describe,it,expect} from 'vitest';
import {spawnSync} from 'node:child_process';
import {existsSync,mkdtempSync,readdirSync,readFileSync,rmSync,truncateSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import Database from 'better-sqlite3';
import {createApplication} from '../../apps/api/src/app.ts';
import {catalog} from '../../apps/client/src/data/catalog';
import {audioIndex} from '../../tools/audio-index.mjs';

const withDir=async(run:(dir:string)=>Promise<void>|void)=>{const dir=mkdtempSync(join(tmpdir(),'distribution-'));try{await run(dir);}finally{rmSync(dir,{recursive:true,force:true});}};
const run=(script:string,args:string[],env:Record<string,string>)=>spawnSync(process.execPath,[script,...args],{encoding:'utf8',env:{...process.env,ENV_FILE:join(tmpdir(),'no-such-env-file'),...env}});

describe('packaged sounds and published recordings',()=>{
  it('packages only the chosen loops and publishes every other sound under its SHA-256',()=>{
    const index=new Map(audioIndex().map(item=>[item.assetUrl,item]));
    for(const content of catalog){const item=index.get(content.assetUrl);expect(item?.file,content.id).toMatch(/^[0-9a-f]{64}\.(wav|mp3)$/);expect(item?.packaged,content.id).toBe(content.packaged??content.loop);if(item?.packaged)expect(content.loop,content.id).toBe(true);}
    // A fresh install must still play the default mix offline, and the rest of the loops come from the server.
    const packaged=catalog.filter(content=>content.packaged).map(content=>content.id);
    expect(packaged).toEqual(expect.arrayContaining(['nature-rain-01','nature-fire-01','asmr-pages-01']));
    expect(packaged.length).toBeLessThan(15);expect(catalog.filter(content=>content.loop&&content.packaged===false).length).toBeGreaterThan(30);
    expect(catalog.filter(content=>content.loop).every(content=>['nature','noise','asmr'].includes(content.kind))).toBe(true);
    expect(catalog.filter(content=>!content.loop).every(content=>['knowledge','fiction','interview'].includes(content.kind))).toBe(true);
  });
  it('serves published sounds with resume, and only well-formed names',()=>withDir(async dir=>{
    const name='a'.repeat(64)+'.mp3';writeFileSync(join(dir,name),'0123456789');writeFileSync(join(dir,'secret.txt'),'no');
    const {app}=createApplication({databasePath:':memory:',audioPublishRoot:dir});
    try{
      const full=await app.inject('/v1/audio/'+name);expect(full.statusCode).toBe(200);expect(full.body).toBe('0123456789');expect(full.headers['content-type']).toContain('audio/mpeg');
      const part=await app.inject({url:'/v1/audio/'+name,headers:{range:'bytes=4-'}});expect(part.statusCode).toBe(206);expect(part.body).toBe('456789');expect(part.headers['content-range']).toBe('bytes 4-9/10');
      expect((await app.inject('/v1/audio/secret.txt')).statusCode).toBe(404);expect((await app.inject('/v1/audio/..%2Fsecret.txt')).statusCode).toBe(404);expect((await app.inject('/v1/audio/'+'b'.repeat(64)+'.mp3')).statusCode).toBe(404);
    }finally{await app.close();}
  }));
  it('reports the feature as absent when no publish folder is configured',async()=>{const {app}=createApplication({databasePath:':memory:'});try{expect((await app.inject('/v1/audio/'+'a'.repeat(64)+'.mp3')).statusCode).toBe(404);}finally{await app.close();}});
});

describe('app releases',()=>{
  it('reports nothing to update before the first release, then the published one',()=>withDir(async dir=>{
    const apk=join(dir,'in.apk');writeFileSync(apk,'fake apk bytes');const releases=join(dir,'releases');
    const {app}=createApplication({databasePath:':memory:',releaseRoot:releases});
    try{
      expect((await app.inject('/v1/app/latest')).json().versionCode).toBe(0);
      const published=run('tools/publish-app.mjs',['--notes','修复问题','--apk',apk,'--dir',releases],{});expect(published.status,published.stderr).toBe(0);
      const latest=(await app.inject('/v1/app/latest')).json();
      expect(latest).toMatchObject({notes:'修复问题',bytes:14,minSupportedCode:0});expect(latest.sha256).toMatch(/^[0-9a-f]{64}$/);expect(latest.url).toBe('/v1/app/apk/'+latest.versionCode);
      const download=await app.inject(latest.url);expect(download.statusCode).toBe(200);expect(download.headers['content-type']).toContain('android.package-archive');expect(download.headers['content-disposition']).toBe(`attachment; filename="mianyu-${latest.versionCode}.apk"`);expect(download.body).toBe('fake apk bytes');
      expect((await app.inject({url:latest.url,headers:{range:'bytes=5-'}})).body).toBe('apk bytes');
      expect((await app.inject('/v1/app/apk/1')).statusCode).toBe(404);expect((await app.inject('/v1/app/apk/..%2Flatest')).statusCode).toBe(404);
    }finally{await app.close();}
  }));
  it('refuses a downgrade and an APK far larger than the packaged sounds',()=>withDir(dir=>{
    const apk=join(dir,'in.apk');writeFileSync(apk,'x');writeFileSync(join(dir,'latest.json'),JSON.stringify({versionCode:9999,minSupportedCode:0}));
    const lower=run('tools/publish-app.mjs',['--notes','n','--apk',apk,'--dir',dir],{});expect(lower.status).toBe(1);expect(lower.stderr).toContain('lower');
    expect(JSON.parse(readFileSync(join(dir,'latest.json'),'utf8')).versionCode).toBe(9999);
    const big=join(dir,'big.apk');writeFileSync(big,'');truncateSync(big,301*1048576);
    const fresh=join(dir,'fresh');const heavy=run('tools/publish-app.mjs',['--notes','n','--apk',big,'--dir',fresh],{});expect(heavy.status).toBe(1);expect(existsSync(fresh)).toBe(false);
  }));
});

describe('database backup',()=>{
  it('captures writes still in the WAL file, verifies the copy and prunes old ones',()=>withDir(dir=>{
    const source=join(dir,'sleep.db'),folder=join(dir,'backups');const db=new Database(source);db.pragma('journal_mode=WAL');db.exec('CREATE TABLE t(v);INSERT INTO t VALUES(42)');
    try{
      const first=run('tools/backup-db.mjs',[],{DATABASE_PATH:source,BACKUP_DIR:folder,BACKUP_KEEP:'2'});expect(first.status,first.stderr).toBe(0);
      const copy=new Database(join(folder,readdirSync(folder)[0]),{readonly:true});expect(copy.prepare('SELECT v FROM t').get()).toEqual({v:42});copy.close();
      for(const old of ['sleep-2020-01-01.db','sleep-2020-01-02.db','unrelated.txt'])writeFileSync(join(folder,old),'');
      expect(run('tools/backup-db.mjs',[],{DATABASE_PATH:source,BACKUP_DIR:folder,BACKUP_KEEP:'2'}).status).toBe(0);
      expect(readdirSync(folder).sort()).toEqual(['sleep-2020-01-02.db',readdirSync(folder).find(name=>/^sleep-20[3-9]|^sleep-202[1-9]/.test(name))!,'unrelated.txt'].sort());
    }finally{db.close();}
  }));
});
