import {cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
// Packs everything the cloud server runs into releases/server/mianyu-server.tar.gz: the API, its production dependencies, the two catalog
// files it reads, the admin tools and the deployment templates. better-sqlite3 carries its Linux binary inside the npm package, so the
// server needs Node.js and nothing else: no npm registry, no compiler, no Git. Audio, the database and .env.production are never in the archive.
const root=fileURLToPath(new URL('../',import.meta.url)),out=join(root,'releases','server'),name='mianyu-server';
const files=['package.json','package-lock.json','apps/api/package.json','apps/api/tsconfig.json','apps/api/src','apps/api/public','apps/client/package.json','apps/client/public/audio/manifest.json','apps/client/public/content-test/catalog.json','packages/contracts','packages/playback','tools/admin.mjs','tools/backup-db.mjs'];
const run=(command,args,cwd)=>spawnSync(command,args,{cwd,encoding:'utf8',shell:process.platform==='win32'});
// Staged outside the repository: inside it, a dependency missing from the bundle would still resolve from the repository's own node_modules.
const work=mkdtempSync(join(tmpdir(),name+'-')),stage=join(work,name);
let child;
try{
  for(const path of files)cpSync(join(root,path),join(stage,path),{recursive:true});
  cpSync(join(root,'apps/api/deploy'),join(stage,'deploy'),{recursive:true});
  const install=run('npm',['ci','--omit=dev','--workspace','@sleep/api','--ignore-scripts','--no-audit','--no-fund'],stage);
  if(install.status!==0)throw new Error('npm ci failed in the staging folder:\n'+install.stdout+install.stderr);
  // Workspace links point back into the staging folder and command shims are for this computer; the server needs neither.
  for(const extra of ['@sleep','.bin'])rmSync(join(stage,'node_modules',extra),{recursive:true,force:true});
  if(!existsSync(join(stage,'node_modules/better-sqlite3/prebuilds/linux-x64.node')))throw new Error('better-sqlite3 no longer ships a Linux binary in its package, so the server would need a compiler. Review this script.');
  const commit=run('git',['rev-parse','--short','HEAD'],root).stdout.trim(),dirty=run('git',['status','--porcelain','--','apps/api','packages','tools/admin.mjs','tools/backup-db.mjs','apps/client/public/audio/manifest.json','apps/client/public/content-test/catalog.json','package-lock.json'],root).stdout.trim()?' + uncommitted changes':'';
  const version=/versionName "([^"]+)"/.exec(readFileSync(join(root,'apps/client/android/app/build.gradle'),'utf8'))?.[1],catalog=JSON.parse(readFileSync(join(stage,'apps/client/public/content-test/catalog.json'),'utf8'));
  writeFileSync(join(stage,'VERSION'),`built ${new Date().toISOString()}\ncommit ${commit}${dirty}\napp ${version}\ncatalog ${catalog.assets.length} sounds\nnode ${process.version} (use the same major version on the server)\n`);
  // Start the staged copy once, the way the server will, so a file missing from the list above fails here and not after the upload.
  const port=20000+Math.floor(Math.random()*20000),data=join(work,'data');mkdirSync(data);
  const env={PATH:process.env.PATH,NODE_ENV:'production',HOST:'127.0.0.1',PORT:String(port),APP_ORIGIN:'https://localhost,capacitor://localhost',DATABASE_PATH:join(data,'check.db'),TRUST_PROXY:'loopback'};
  if(process.env.SystemRoot)env.SystemRoot=process.env.SystemRoot;
  child=spawn(process.execPath,['apps/api/src/server.ts'],{cwd:stage,env,stdio:['ignore','pipe','pipe']});
  let log='';child.stdout.on('data',chunk=>log+=chunk);child.stderr.on('data',chunk=>log+=chunk);
  let health;
  for(let attempt=0;attempt<50&&!health&&child.exitCode===null;attempt++){await new Promise(resolve=>setTimeout(resolve,200));health=await fetch(`http://127.0.0.1:${port}/v1/health`).then(response=>response.json()).catch(()=>null);}
  if(!health?.ok)throw new Error('The staged API did not start:\n'+log);
  const items=(await (await fetch(`http://127.0.0.1:${port}/v1/catalog`)).json()).items.length;
  if(health.recommendation.availableCandidates<1||items<catalog.assets.length)throw new Error(`The staged API started without its catalog: ${items} sounds, ${health.recommendation.availableCandidates} recommendation candidates.`);
  console.log(`Staged API answered: ${items} sounds, ${health.recommendation.availableCandidates} recommendation candidates`);
  const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;child=null;
  // Relative names only: GNU tar reads a Windows drive letter as a remote host.
  const archive=run('tar',['-czf',name+'.tar.gz',name],work);
  if(archive.status!==0)throw new Error('tar failed:\n'+archive.stderr);
  mkdirSync(out,{recursive:true});const target=join(out,name+'.tar.gz');cpSync(join(work,name+'.tar.gz'),target);
  console.log(`Wrote ${target}\n${(statSync(target).size/1048576).toFixed(1)} MB, SHA-256 ${createHash('sha256').update(readFileSync(target)).digest('hex')}`);
}catch(error){console.error(error.message);process.exitCode=1;
}finally{
  if(child&&child.exitCode===null){const exited=new Promise(resolve=>child.once('exit',resolve));child.kill();await exited;}
  rmSync(work,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
