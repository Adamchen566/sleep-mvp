import {createApplication} from '../apps/api/src/app.ts';
const [command,username]=process.argv.slice(2);
if(command!=='grant-admin'||!username){console.error('Usage: node tools/admin.mjs grant-admin <username>');process.exit(1);}
const {app,db}=createApplication();
const changed=db.prepare("UPDATE users SET role='admin' WHERE canonical=?").run(username.normalize('NFKC').trim().toLowerCase());
console.log(changed.changes?'Administrator role assigned locally.':'No matching account.');
await app.close();
