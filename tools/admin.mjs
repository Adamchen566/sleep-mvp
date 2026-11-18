import {existsSync,appendFileSync,readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
// Manage the running server's data: .env.production when it exists (the tunnel-facing service), else the development .env; ENV_FILE overrides.
const root=fileURLToPath(new URL('../',import.meta.url));
const envPath=process.env.ENV_FILE?resolve(process.env.ENV_FILE):existsSync(root+'.env.production')?root+'.env.production':root+'.env';
console.error('Using '+envPath);
const [command,username,extra]=process.argv.slice(2);
const usage=`Usage:
  node tools/admin.mjs grant-admin <username>
  node tools/admin.mjs init-secret                     add AI_KEY_SECRET to the env file (once; back it up)
  node tools/admin.mjs set-ai-key <username> [daily]   paste the DeepSeek key when asked (default 20/day)
  node tools/admin.mjs set-ai-limit <username> <daily>
  node tools/admin.mjs disable-ai-key <username>
  node tools/admin.mjs ai-usage [days]                 per-user calls, failures and tokens (default 7 days)
  node tools/admin.mjs delete-user <username>          permanently delete the account and everything it owns
  node tools/admin.mjs reset-password <username>       set a temporary password and sign the account out everywhere`;
if(command==='init-secret'){
  // Losing this secret only means re-entering each user's key; leaking it together with data/sleep.db exposes all keys.
  if(existsSync(envPath)&&/^AI_KEY_SECRET=.+/m.test(readFileSync(envPath,'utf8'))){console.log('AI_KEY_SECRET already set; not replaced.');process.exit(0);}
  appendFileSync(envPath,`\nAI_KEY_SECRET=${randomBytes(32).toString('base64')}\n`);console.log('AI_KEY_SECRET added. Back up this env file separately from the database, then restart the API.');process.exit(0);
}
if(existsSync(envPath))process.loadEnvFile(envPath);
const {createApplication}=await import('../apps/api/src/app.ts');
const {digest,passwordHash}=await import('../apps/api/src/auth.ts');
const {app,db,aiKeys}=createApplication();
const canonical=value=>value.normalize('NFKC').trim().toLowerCase();
const user=()=>{if(!username){console.error(usage);process.exit(1);}const row=db.prepare('SELECT id,username FROM users WHERE canonical=?').get(canonical(username));if(!row){console.error('No matching account: '+username);process.exit(1);}return row;};
const daily=(value,fallback)=>{const n=value===undefined?fallback:Number(value);if(!Number.isInteger(n)||n<0||n>1000){console.error('Daily limit must be an integer 0-1000');process.exit(1);}return n;};
// Reads the key without echoing it, so it never appears on screen, in shell history or in the process list.
const secretInput=prompt=>new Promise(resolve=>{
  if(!process.stdin.isTTY){let data='';process.stdin.setEncoding('utf8').on('data',c=>data+=c).on('end',()=>resolve(data.trim()));return;}
  process.stdout.write(prompt);let value='';process.stdin.setRawMode(true).resume().setEncoding('utf8');
  const onData=char=>{for(const c of char){if(c==='\r'||c==='\n'){process.stdin.setRawMode(false).pause().off('data',onData);process.stdout.write('\n');resolve(value.trim());return;}if(c==='\u0003')process.exit(130);if(c==='\u0008'||c==='\u007f')value=value.slice(0,-1);else value+=c;}};
  process.stdin.on('data',onData);
});
try{
  if(command==='grant-admin'){const changed=db.prepare("UPDATE users SET role='admin' WHERE canonical=?").run(canonical(username??''));console.log(changed.changes?'Administrator role assigned locally.':'No matching account.');}
  else if(command==='set-ai-key'){
    const target=user(),limit=daily(extra,20);if(!aiKeys.configured()){console.error('AI_KEY_SECRET is missing: run  node tools/admin.mjs init-secret  first.');process.exit(1);}
    const key=await secretInput(`DeepSeek key for ${target.username} (input hidden): `);
    // Check the key before saving it, so a rejected key (the earlier 401) is caught here instead of silently falling back to rules.
    const response=await fetch('https://api.deepseek.com/models',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(10000)}).catch(error=>({ok:false,status:error.name}));
    if(!response.ok){console.error(`DeepSeek rejected or could not check the key (${response.status}); nothing saved.`);process.exit(1);}
    aiKeys.set(target.id,key,limit);console.log(`Saved key ending ${key.slice(-4)} for ${target.username}, ${limit} AI recommendations per day.`);
  }
  else if(command==='set-ai-limit'){const target=user();console.log(aiKeys.setLimit(target.id,daily(extra))?'Daily limit updated.':'This user has no key yet.');}
  else if(command==='disable-ai-key'){const target=user();console.log(aiKeys.disable(target.id)?'Key disabled; this user now gets rule-based recommendations.':'This user has no key.');}
  else if(command==='delete-user'){const target=user();db.prepare('DELETE FROM users WHERE id=?').run(target.id);console.log('Deleted '+target.username+' and the data it owned.');}
  // Recovery codes are no longer shown in the app; until phone verification exists, a forgotten password is reset here
  // after the user asks through 使用反馈. The temporary password is printed once; send it to the user. The app has no change-password screen yet, so it stays in use.
  else if(command==='reset-password'){const target=user(),alphabet='abcdefghjkmnpqrstuvwxyz23456789',bytes=randomBytes(10),temporary=[...bytes].map(b=>alphabet[b%alphabet.length]).join('');
    db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(await passwordHash(temporary),target.id);const out=db.prepare('DELETE FROM sessions WHERE owner_id=?').run(target.id);
    console.log(`Temporary password for ${target.username}: ${temporary}
Signed out of ${out.changes} session(s).`);}
  else if(command==='ai-usage'){
    const days=daily(username,7),since=Date.now()-days*86400000;
    const rows=aiKeys.list().map(k=>{const s=db.prepare("SELECT COUNT(*) AS calls,SUM(status='success') AS ok,SUM(status='failed') AS failed,COALESCE(SUM(input_tokens),0) AS input,COALESCE(SUM(output_tokens),0) AS output,(SELECT error_code FROM recommendation_attempts WHERE owner_hash=? AND status='failed' ORDER BY created_at DESC LIMIT 1) AS lastError FROM recommendation_attempts WHERE owner_hash=? AND created_at>=?").get(digest('recommend:'+k.owner_id),digest('recommend:'+k.owner_id),since);
      return {user:k.username,key:'…'+k.last4,enabled:!!k.enabled,daily:k.daily_limit,calls:s.calls,ok:s.ok??0,failed:s.failed??0,inputTokens:s.input,outputTokens:s.output,lastError:s.lastError??''};});
    console.log(`Last ${days} day(s):`);console.table(rows);
  }
  else{console.error(usage);process.exitCode=1;}
}finally{await app.close();}
