import {createApplication} from './app.ts';
const {app}=createApplication();
const port=Number(process.env.PORT??4174),host=process.env.HOST??'127.0.0.1';
await app.listen({port,host});
console.log(`Sleep API listening on http://${host}:${port}`);
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{void app.close().then(()=>process.exit(0));});
