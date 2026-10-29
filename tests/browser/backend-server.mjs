import {createApplication} from '../../apps/api/src/app.ts';
import {createServer} from 'vite';
import {resolve} from 'node:path';
import {openDatabase} from '../../apps/api/src/db.ts';
const databasePath=resolve('.tools/test-dbs/browser-'+process.pid+'.db');
const api=createApplication({databasePath,origins:['http://localhost:5177'],recommendation:{enabled:false}});
await api.app.listen({host:'127.0.0.1',port:4175});
// This server and its database exist only for automated browser checks.
const vite=await createServer({configFile:resolve('apps/client/vite.config.ts'),root:resolve('apps/client'),server:{port:5177,proxy:{'/v1':{target:'http://127.0.0.1:4175'}}}});
await vite.listen();
// Test-only IPC: promote an account without adding a public admin endpoint.
process.stdin.setEncoding('utf8');
process.stdin.on('data',value=>{if(value.trim()==='promote-browser-admin'){const db=openDatabase(databasePath);db.prepare("UPDATE users SET role='admin' WHERE canonical='browseradmin'").run();db.close();}});
