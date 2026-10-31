import {existsSync,mkdirSync,readdirSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import Database from 'better-sqlite3';
// Daily online backup of the running server's database. Copying sleep.db by hand can miss recent writes still in the WAL file.
// AI_KEY_SECRET in the env file is deliberately not copied here: a backup and its secret together would expose every stored key.
const root=fileURLToPath(new URL('../',import.meta.url));
const envPath=process.env.ENV_FILE?resolve(process.env.ENV_FILE):existsSync(root+'.env.production')?root+'.env.production':root+'.env';
if(existsSync(envPath))process.loadEnvFile(envPath);
const source=resolve(root,process.env.DATABASE_PATH??'data/sleep.db'),folder=resolve(root,process.env.BACKUP_DIR??'../sleep-backups'),keep=Number(process.env.BACKUP_KEEP??14);
if(!existsSync(source)){console.error('No database at '+source);process.exit(1);}
mkdirSync(folder,{recursive:true});
const target=resolve(folder,`sleep-${new Date().toISOString().slice(0,10)}.db`);
const db=new Database(source,{readonly:true});
await db.backup(target);db.close();
const copy=new Database(target);copy.pragma('journal_mode=DELETE');const check=copy.pragma('integrity_check',{simple:true});copy.close();
if(check!=='ok'){rmSync(target,{force:true});console.error('Backup failed its integrity check: '+check);process.exit(1);}
for(const old of readdirSync(folder).filter(name=>/^sleep-\d{4}-\d{2}-\d{2}\.db$/.test(name)).sort().slice(0,-keep))rmSync(resolve(folder,old));
console.log('Backed up to '+target);
