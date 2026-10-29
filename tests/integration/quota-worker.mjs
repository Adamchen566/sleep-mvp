import {parentPort,workerData} from 'node:worker_threads';
import {openDatabase} from '../../apps/api/src/db.ts';
import {quotaService} from '../../apps/api/src/quota.ts';
const db=openDatabase(workerData.path);
try{const job=quotaService(db,()=>workerData.now).reserve(workerData.owner,{kind:'fiction',theme:'concurrency fixture',voiceId:'fixture',idempotencyKey:workerData.key});parentPort.postMessage({ok:true,id:job.id});}
catch(error){parentPort.postMessage({ok:false,code:error.code});}
finally{db.close();}
