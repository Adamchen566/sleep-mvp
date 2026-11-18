import Database from 'better-sqlite3';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
export function openDatabase(path:string){
  if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
  const db=new Database(path);db.pragma('foreign_keys=ON');db.pragma('journal_mode=WAL');db.pragma('busy_timeout=5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,username TEXT NOT NULL,canonical TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,csrf TEXT NOT NULL,expires_at INTEGER NOT NULL);
    -- Recovery codes were removed on 2026-11-19 (phone verification will replace them); drop any that older versions stored.
    DROP TABLE IF EXISTS recovery_codes;
    CREATE TABLE IF NOT EXISTS preferences(owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,revision INTEGER NOT NULL,json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS favorites(owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,content_id TEXT NOT NULL,revision INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner_id,content_id));
    CREATE TABLE IF NOT EXISTS combos(owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,id TEXT NOT NULL,name TEXT NOT NULL,layers_json TEXT NOT NULL,revision INTEGER NOT NULL,deleted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(owner_id,id));
    CREATE TABLE IF NOT EXISTS quota_buckets(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,kind TEXT NOT NULL CHECK(kind IN ('base','extra')),day TEXT,capacity INTEGER NOT NULL CHECK(capacity>=0),reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved>=0),used INTEGER NOT NULL DEFAULT 0 CHECK(used>=0),expires_at INTEGER NOT NULL,CHECK(reserved+used<=capacity),UNIQUE(owner_id,day));
    CREATE TABLE IF NOT EXISTS generation_jobs(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,idempotency_key TEXT NOT NULL,payload_hash TEXT NOT NULL,kind TEXT NOT NULL,theme TEXT NOT NULL,voice_id TEXT NOT NULL,day TEXT NOT NULL,bucket_id TEXT NOT NULL REFERENCES quota_buckets(id),state TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,output_id TEXT,error TEXT,UNIQUE(owner_id,idempotency_key));
    CREATE TABLE IF NOT EXISTS quota_events(job_id TEXT NOT NULL REFERENCES generation_jobs(id),type TEXT NOT NULL CHECK(type IN ('reserve','settle','release')),created_at INTEGER NOT NULL,PRIMARY KEY(job_id,type));
    CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY,owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,anonymous_hash TEXT,idempotency_key TEXT NOT NULL,payload_hash TEXT NOT NULL,kind TEXT NOT NULL,message TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'submitted',reply TEXT,resolution_json TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
    CREATE UNIQUE INDEX IF NOT EXISTS feedback_user_key ON feedback(owner_id,idempotency_key) WHERE owner_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS feedback_anon_key ON feedback(anonymous_hash,idempotency_key) WHERE anonymous_hash IS NOT NULL;
    CREATE TABLE IF NOT EXISTS quota_grants(id TEXT PRIMARY KEY,request_id TEXT UNIQUE NOT NULL REFERENCES feedback(id),owner_id TEXT NOT NULL REFERENCES users(id),count INTEGER NOT NULL CHECK(count>0),expires_at INTEGER NOT NULL,admin_id TEXT NOT NULL REFERENCES users(id),created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS admin_actions(id TEXT PRIMARY KEY,admin_id TEXT NOT NULL REFERENCES users(id),request_id TEXT NOT NULL,action TEXT NOT NULL,created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS private_assets(id TEXT PRIMARY KEY,owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,relative_path TEXT NOT NULL,sha256 TEXT NOT NULL,duration_ms INTEGER NOT NULL CHECK(duration_ms>0),created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,reset_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS recommendation_requests(owner_hash TEXT NOT NULL,request_key TEXT NOT NULL,payload_hash TEXT NOT NULL,created_at INTEGER NOT NULL,response_json TEXT,PRIMARY KEY(owner_hash,request_key));
    CREATE TABLE IF NOT EXISTS recommendation_attempts(id TEXT PRIMARY KEY,owner_hash TEXT NOT NULL,created_at INTEGER NOT NULL,model TEXT NOT NULL,status TEXT NOT NULL,input_tokens INTEGER,output_tokens INTEGER,cache_hit_tokens INTEGER,error_code TEXT);
    CREATE INDEX IF NOT EXISTS recommendation_attempt_time ON recommendation_attempts(created_at);
    CREATE INDEX IF NOT EXISTS recommendation_attempt_owner ON recommendation_attempts(owner_hash,created_at);
    CREATE TABLE IF NOT EXISTS listening_ratings(session_key TEXT PRIMARY KEY,owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,rating TEXT NOT NULL CHECK(rating IN ('fast','ok','none')),mood TEXT,content_json TEXT NOT NULL,played_ms INTEGER NOT NULL CHECK(played_ms>=0),created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS listening_rating_time ON listening_ratings(updated_at);
    CREATE TABLE IF NOT EXISTS user_ai_keys(owner_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,ciphertext TEXT NOT NULL,last4 TEXT NOT NULL,daily_limit INTEGER NOT NULL CHECK(daily_limit>=0),enabled INTEGER NOT NULL DEFAULT 1,updated_at INTEGER NOT NULL);
  `);
  return db;
}
export type SleepDatabase=ReturnType<typeof openDatabase>;
export function atomic<T>(db:SleepDatabase,fn:()=>T):T{return db.transaction(fn).immediate();}
