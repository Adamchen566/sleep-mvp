// 眠屿 app icon, direction "沉岛": a pearl half sunk in night water, moonlight breaking into a waveform below it.
// Writes the full icon plus the separated layers Android's adaptive icon needs.
import {mkdirSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url)),out=join(R,'final');mkdirSync(out,{recursive:true});
const CX=512,CY=436,RAD=258,WATER=596;
const CONTACT_RX=Math.sqrt(RAD*RAD-(WATER-CY)*(WATER-CY)),CONTACT_RY=CONTACT_RX*.2;
const defs=`
 <linearGradient id="night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#113c4c"/><stop offset=".42" stop-color="#0a2835"/><stop offset=".72" stop-color="#061721"/><stop offset="1" stop-color="#03090d"/></linearGradient>
 <radialGradient id="halo" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="520"><stop offset="0" stop-color="#a7e5d3" stop-opacity=".38"/><stop offset=".55" stop-color="#a7e5d3" stop-opacity=".1"/><stop offset="1" stop-color="#a7e5d3" stop-opacity="0"/></radialGradient>
 <radialGradient id="pearl" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${CY}" r="${RAD}" fx="${CX-92}" fy="${CY-112}"><stop offset="0" stop-color="#ffffff"/><stop offset=".2" stop-color="#eefbf6"/><stop offset=".5" stop-color="#bcefdd"/><stop offset=".8" stop-color="#6cc6ad"/><stop offset="1" stop-color="#2c8370"/></radialGradient>
 <radialGradient id="bounce" gradientUnits="userSpaceOnUse" cx="${CX}" cy="${WATER+30}" r="${RAD*.9}"><stop offset="0" stop-color="#eafff8" stop-opacity=".42"/><stop offset="1" stop-color="#eafff8" stop-opacity="0"/></radialGradient>
 <radialGradient id="lilac" gradientUnits="userSpaceOnUse" cx="${CX+205}" cy="${CY+40}" r="${RAD*.8}"><stop offset="0" stop-color="#c8b8e0" stop-opacity=".62"/><stop offset="1" stop-color="#c8b8e0" stop-opacity="0"/></radialGradient>
 <radialGradient id="sky" gradientUnits="userSpaceOnUse" cx="${CX-215}" cy="${CY+70}" r="${RAD*.7}"><stop offset="0" stop-color="#a8c8e8" stop-opacity=".55"/><stop offset="1" stop-color="#a8c8e8" stop-opacity="0"/></radialGradient>
 <linearGradient id="contact" gradientUnits="userSpaceOnUse" x1="${CX-CONTACT_RX}" y1="0" x2="${CX+CONTACT_RX}" y2="0"><stop offset="0" stop-color="#f2fffa" stop-opacity="0"/><stop offset=".2" stop-color="#f2fffa"/><stop offset=".8" stop-color="#f2fffa"/><stop offset="1" stop-color="#f2fffa" stop-opacity="0"/></linearGradient>
 <linearGradient id="sunk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a7e5d3" stop-opacity=".34"/><stop offset="1" stop-color="#a7e5d3" stop-opacity="0"/></linearGradient>
 <clipPath id="abovewater"><rect width="1024" height="${WATER}"/><ellipse cx="${CX}" cy="${WATER}" rx="${CONTACT_RX}" ry="${CONTACT_RY}"/></clipPath>
 <filter id="b2" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.8"/></filter>
 <filter id="b6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
 <filter id="b22" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="22"/></filter>`;
const background=`<rect width="1024" height="1024" fill="url(#night)"/><rect width="1024" height="1024" fill="url(#halo)"/>`;
const sparks=[[196,214,8,.75],[838,176,6,.6],[790,330,4.5,.5],[256,92,4,.4]].map(([x,y,r,o])=>`<circle cx="${x}" cy="${y}" r="${r*2.4}" fill="#a7e5d3" opacity="${o*.3}" filter="url(#b6)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#e9f6f2" opacity="${o}"/>`).join('');
const ripples=[[CONTACT_RX+96,WATER+6,.2,13,.42],[CONTACT_RX+196,WATER+14,.2,9,.2]].map(([rx,cy,k,w,o])=>`<ellipse cx="${CX}" cy="${cy}" rx="${rx}" ry="${rx*k}" fill="none" stroke="#a7e5d3" stroke-width="${w}" opacity="${o}"/>`).join('');
// Moonlight on the water; read sideways it is also a waveform.
const glints=[[268,732,15,.74,-8],[112,770,13,.52,-86],[88,770,13,.46,66],[168,806,11,.36,16],[52,840,9,.26,-50],[60,840,9,.22,42],[50,872,7,.13,-6]].map(([w,y,h,o,dx])=>`<rect x="${CX-w/2+dx}" y="${y-h/2}" width="${w}" height="${h}" rx="${h/2}" fill="#c9f3e6" opacity="${o}"/>`).join('');
const pearl=`
 <ellipse cx="${CX}" cy="${WATER+70}" rx="${CONTACT_RX*.96}" ry="96" fill="url(#sunk)" filter="url(#b22)"/>
<circle cx="${CX}" cy="${CY}" r="${RAD+14}" fill="#a7e5d3" opacity=".36" filter="url(#b22)"/>
 ${ripples}
 <g clip-path="url(#abovewater)"><circle cx="${CX}" cy="${CY}" r="${RAD}" fill="url(#pearl)"/><circle cx="${CX}" cy="${CY}" r="${RAD}" fill="url(#lilac)"/><circle cx="${CX}" cy="${CY}" r="${RAD}" fill="url(#sky)"/><circle cx="${CX}" cy="${CY}" r="${RAD}" fill="url(#bounce)"/>
  <ellipse cx="${CX-96}" cy="${CY-120}" rx="44" ry="26" transform="rotate(-34 ${CX-96} ${CY-120})" fill="#fff" opacity=".72" filter="url(#b6)"/></g>
 <ellipse cx="${CX}" cy="${WATER}" rx="${CONTACT_RX}" ry="${CONTACT_RY}" fill="none" stroke="url(#contact)" stroke-width="8" opacity=".9" clip-path="url(#front)"/>
 <g filter="url(#b2)">${glints}</g>`;
const front=`<clipPath id="front"><rect y="${WATER}" width="1024" height="${1024-WATER}"/></clipPath>`;
const wrap=(body,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><title>眠屿</title><defs>${defs}${front}${extra}</defs>${body}</svg>\n`;
writeFileSync(join(out,'icon.svg'),wrap(background+sparks+pearl));
writeFileSync(join(out,'background.svg'),wrap(background+sparks));
// Foreground for adaptive icons: shrunk into the 66/108 safe zone, transparent behind.
writeFileSync(join(out,'foreground.svg'),wrap(`<g transform="translate(512 512) scale(.8) translate(-512 -490)">${pearl}</g>`));
// Android 13 themed icon: one flat shape, tinted by the system.
writeFileSync(join(out,'monochrome.svg'),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><title>眠屿</title><defs><clipPath id="m"><rect width="1024" height="${WATER}"/><ellipse cx="${CX}" cy="${WATER}" rx="${CONTACT_RX}" ry="${CONTACT_RY}"/></clipPath></defs><g transform="translate(512 512) scale(.72) translate(-512 -510)"><circle cx="${CX}" cy="${CY}" r="${RAD}" fill="#fff" clip-path="url(#m)"/><rect x="${CX-290}" y="650" width="580" height="22" rx="11" fill="#fff"/><rect x="${CX-170}" y="704" width="340" height="20" rx="10" fill="#fff"/><rect x="${CX-80}" y="756" width="160" height="18" rx="9" fill="#fff"/></g></svg>\n`);
