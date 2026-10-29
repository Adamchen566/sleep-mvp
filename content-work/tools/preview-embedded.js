
const mixers={};
function layer(root,path,label,gain){const d=document.createElement('div');const a=document.createElement('audio');a.src=path;a.preload='none';a.loop=true;a.volume=gain;const name=document.createElement('span');name.textContent=label+' ';const v=document.createElement('input');v.type='range';v.min=0;v.max=.8;v.step=.01;v.value=gain;v.setAttribute('aria-label',label+' 音量');v.oninput=()=>{a.volume=Number(v.value)};d.append(name,v,a);root.querySelector('.layers').append(d);return a;}
document.querySelectorAll('article[data-tracks]').forEach(root=>{mixers[root.id]=JSON.parse(root.dataset.tracks).map(t=>layer(root,t.file_path,t.content_id,t.gain_linear));});
function stopAll(){document.querySelectorAll('audio').forEach(a=>a.pause());}
async function playMix(id){stopAll();try{await Promise.all(mixers[id].map(a=>a.play()));}catch(e){stopMix(id);alert('播放失败，请使用单轨播放器，或通过本地HTTP服务打开此目录。');}}
function stopMix(id){mixers[id].forEach(a=>{a.pause();a.currentTime=0;});}
function addThird(id){if(mixers[id].length>=3){alert('最多三轨。');return;}const root=document.getElementById(id);const s=root.querySelector('select');mixers[id].push(layer(root,s.value,s.selectedOptions[0].textContent,.2));}
document.querySelectorAll('#sounds audio').forEach(a=>{a.volume=.3;});
document.querySelectorAll('audio[controls]').forEach(a=>a.addEventListener('play',()=>{document.querySelectorAll('audio').forEach(b=>{if(b!==a)b.pause();});}));
