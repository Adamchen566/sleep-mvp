// Four directions for the 眠屿 icon, each a 1024 square SVG. Colours come from apps/client/src/deep-sea.css.
import {mkdirSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url)),out=join(R,'concepts');mkdirSync(out,{recursive:true});
const defs=`
 <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#14404f"/><stop offset=".5" stop-color="#0a2330"/><stop offset="1" stop-color="#03080b"/></linearGradient>
 <radialGradient id="pearl" cx=".5" cy=".5" r=".5" fx=".34" fy=".28"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#d9f5ec"/><stop offset=".68" stop-color="#a7e5d3"/><stop offset="1" stop-color="#4fae98"/></radialGradient>
 <radialGradient id="halo"><stop offset="0" stop-color="#a7e5d3" stop-opacity=".5"/><stop offset=".5" stop-color="#a7e5d3" stop-opacity=".13"/><stop offset="1" stop-color="#a7e5d3" stop-opacity="0"/></radialGradient>
 <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>`;
const svg=(body,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>${defs}${extra}</defs><rect width="1024" height="1024" fill="url(#sea)"/>${body}</svg>`;
const concepts={
 // 沉岛: a pearl half sunk in dark water. Moon, island and "沉下去" in one shape.
 a:svg(`<circle cx="512" cy="470" r="430" fill="url(#halo)"/>
  <g clip-path="url(#above)"><circle cx="512" cy="500" r="226" fill="url(#pearl)"/></g>
  <rect y="590" width="1024" height="434" fill="#04131b" opacity=".82"/>
  <g clip-path="url(#below)"><circle cx="512" cy="680" r="226" fill="url(#pearl)" opacity=".26" filter="url(#soft)"/></g>
  <g fill="none" stroke="#a7e5d3" stroke-linecap="round">
   <ellipse cx="512" cy="590" rx="262" ry="34" stroke-width="14" opacity=".78"/>
   <ellipse cx="512" cy="600" rx="352" ry="66" stroke-width="10" opacity=".36"/>
   <ellipse cx="512" cy="612" rx="444" ry="104" stroke-width="7" opacity=".16"/></g>`,
  `<clipPath id="above"><rect width="1024" height="590"/></clipPath><clipPath id="below"><rect y="590" width="1024" height="434"/></clipPath>`),
 // 声屿: the island is a waveform, the moon sits over it.
 b:svg(`<circle cx="512" cy="330" r="330" fill="url(#halo)"/><circle cx="512" cy="312" r="118" fill="url(#pearl)"/>
  ${[[172,70],[262,136],[352,214],[442,292],[532,250],[622,312],[712,206],[802,104]].map(([x,h])=>`<rect x="${x}" y="${690-h}" width="50" height="${h}" rx="25" fill="#a7e5d3"/><rect x="${x}" y="706" width="50" height="${h*.48}" rx="25" fill="#a7e5d3" opacity=".22"/>`).join('')}`),
 // 涟漪: seen from above, a pearl in the water with sound spreading out.
 c:svg(`<circle cx="512" cy="512" r="470" fill="url(#halo)"/>
  <g fill="none" stroke="#a7e5d3"><circle cx="512" cy="512" r="248" stroke-width="20" opacity=".72"/><circle cx="512" cy="512" r="344" stroke-width="13" opacity=".34"/><circle cx="512" cy="512" r="440" stroke-width="8" opacity=".15"/></g>
  <circle cx="512" cy="512" r="148" fill="url(#pearl)"/>`),
 // 月屿: a crescent cradling a small pearl.
 d:svg(`<circle cx="512" cy="512" r="440" fill="url(#halo)"/>
  <path d="M640 196A336 336 0 1 0 828 640 268 268 0 0 1 640 196Z" fill="url(#pearl)"/>
  <circle cx="650" cy="438" r="66" fill="url(#pearl)"/>`),
};
for(const [k,s] of Object.entries(concepts))writeFileSync(join(out,k+'.svg'),s);
