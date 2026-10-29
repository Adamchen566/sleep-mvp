import {mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const output=fileURLToPath(new URL('../apps/client/public/audio/',import.meta.url));
await mkdir(output,{recursive:true});
const rate=24000,seconds=24,n=rate*seconds;
const specs=[['rain',71,0.82],['waves',171,0.14],['forest',491,0.42],['fire',951,0.62],['white',87,1],['pink',618,0.3],['brown',356,0.05],['pages',891,0.72]];
const report=[];
for(const [id,seed,alpha] of specs){
  let state=seed,lp=0,low=0;
  const random=()=>{state=(1664525*state+1013904223)>>>0;return state/2147483648-1;};
  const samples=new Float64Array(n);let peak=0;
  for(let i=0;i<n;i++){
    const w=random();lp+=alpha*(w-lp);low+=0.002*(lp-low);let value=lp-low;
    const t=i/rate;
    if(id==='waves')value*=0.40+0.60*Math.pow((Math.sin(2*Math.PI*t/8)+1)/2,2);
    if(id==='rain')value*=0.65+0.12*Math.sin(2*Math.PI*t/12);
    if(id==='forest')value=value*0.3+0.012*Math.sin(2*Math.PI*920*t)*Math.pow(Math.max(0,Math.sin(2*Math.PI*t/6)),14);
    if(id==='fire')value*=0.3+0.7*Math.pow(Math.max(0,Math.sin(2*Math.PI*t/0.75)),14);
    if(id==='pages')value*=0.08+0.92*Math.pow(Math.max(0,Math.sin(2*Math.PI*t/4)),5);
    samples[i]=value;peak=Math.max(peak,Math.abs(value));
  }
  // Equal-power circular crossfade keeps the loop seam quiet without a silence gap.
  const overlap=rate;const length=n-overlap;const out=new Float64Array(length);
  out.set(samples.subarray(0,length));
  for(let i=0;i<overlap;i++){const a=i/overlap*Math.PI/2;out[i]=samples[length+i]*Math.cos(a)+samples[i]*Math.sin(a);}
  let finalPeak=0;for(const x of out)finalPeak=Math.max(finalPeak,Math.abs(x));
  const buffer=Buffer.alloc(44+length*2);buffer.write('RIFF');buffer.writeUInt32LE(36+length*2,4);buffer.write('WAVEfmt ',8);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(length*2,40);
  for(let i=0;i<length;i++)buffer.writeInt16LE(Math.round(out[i]/finalPeak*0.78*32767),44+i*2);
  await writeFile(`${output}${id}.wav`,buffer);
  report.push({id,file:`${id}.wav`,durationMs:length/rate*1000,sha256:createHash('sha256').update(buffer).digest('hex'),origin:'Self-authored procedural playback fixture; not field recording or final catalog asset',peakDbfs:20*Math.log10(0.78)});
}
await writeFile(`${output}manifest.json`,JSON.stringify({version:1,technicalFixtures:true,assets:report},null,2));
console.log(`Generated ${report.length} original playback fixtures in ${output}`);
