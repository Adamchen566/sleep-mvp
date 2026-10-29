import React from 'react';
export function Icon({name,size=24}:{name:string;size?:number}){const shapes:Record<string,React.ReactNode>={
  moon:<path d="M20.7 14.3A8.9 8.9 0 0 1 9.7 3.4 9 9 0 1 0 20.7 14.3Z"/>,
  play:<path d="m9 5 11 7-11 7Z"/>,pause:<><path d="M8 5v14M16 5v14"/></>,
  shuffle:<><path d="m17 3 4 4-4 4M3 17l4-1 9-9h5M3 7l4 1 9 9h5m-4-4 4 4-4 4"/></>,
  plus:<path d="M12 5v14M5 12h14"/>,close:<path d="m6 6 12 12M6 18 18 6"/>,
  bookmark:<path d="M6 3h12v18l-6-4-6 4Z"/>,
  edit:<><path d="m16 3 5 5-12 12-6 1 1-6Z"/><path d="m13 6 5 5"/></>,
  trash:<><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></>,
  info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/></>,
  settings:<><path d="m9 3 1-1h4l1 3 3 1 3 1-1 4v2l1 4-3 1-3 1-1 3h-4l-1-3-3-1-3-1 1-4v-2L3 7l3-1 3-1Z"/><circle cx="12" cy="12" r="3"/></>,
  heart:<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>,
  sliders:<><path d="M5 3v7m0 4v7M12 3v12m0 4v2M19 3v3m0 4v11M2 10h6m1 5h6m1-9h6"/></>,
  volume:<><path d="m11 5-6 4H2v6h3l6 4ZM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  message:<path d="M21 11a9 9 0 0 1-9 9H4l-2 2v-11a9 9 0 0 1 19 0ZM7 10h10M7 14h6"/>,
  send:<path d="m3 3 19 9-19 9 4-9ZM7 12h15"/>,
  cloud:<><path d="M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13-1 5.5 5.5 0 0 1 0 11M12 11v10m-3-3 3 3 3-3"/></>,
  check:<path d="m5 12 4 4L20 5"/>,back:<path d="m15 5-7 7 7 7"/>,
  waves:<><path d="M2 7q3-4 6 0t6 0 6 0M2 12q3-4 6 0t6 0 6 0M2 17q3-4 6 0t6 0 6 0"/></>,
  rain:<><path d="M5 14a5 5 0 0 1 0-10 7 7 0 0 1 13 2 4 4 0 0 1 1 8M6 17l-2 4m8-4-2 4m8-4-2 4"/></>,
  forest:<><path d="m12 2-7 10h4l-6 6h18l-6-6h4ZM12 18v4"/></>,
  fire:<path d="M13 2s2 6-2 9c0 0-2-2-2-4-5 4-6 9-2 13 4 4 12 1 12-5 0-4-3-6-3-6s1 4-2 5c1-6-1-12-1-12Z"/>,
  noise:<><path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/></>,
  pages:<><path d="M12 5C8 2 4 3 2 4v15c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1ZM12 5v15"/></>,
};return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]??shapes.moon}</svg>;}
export function Scene({variant='rain'}:{variant?:string}){return <svg className={'scene scene-'+variant} viewBox="0 0 520 280" preserveAspectRatio="xMidYMid slice" role="img" aria-label={variant==='waves'?'夜晚的海面':'夜雨中的窗和月亮'}>
  <defs><linearGradient id="sky" x2="0" y2="1"><stop stopColor="#3b5866"/><stop offset="1" stopColor="#233e4c"/></linearGradient><linearGradient id="reflection" x2="0" y2="1"><stop stopColor="#cfceb3" stopOpacity=".3"/><stop offset="1" stopColor="#cfceb3" stopOpacity="0"/></linearGradient></defs>
  <rect width="520" height="280" rx="24" fill="url(#sky)"/><circle cx="367" cy="70" r="27" fill="#e6d9b9"/>
  <path d="M0 186Q90 160 185 186T375 184T560 180V280H0Z" fill="#193440"/><path d="M0 217Q120 192 240 217T520 218V280H0Z" fill="#142c36"/>
  <path d="m360 111-27 117h67l-24-117" fill="url(#reflection)"/>
  {[0,1,2,3,4].map(i=><path key={i} d={`M${329-i*4} ${149+i*17}h${58+i*8}`} stroke="#bac5b5" strokeOpacity={.32-i*.04} strokeWidth="1.5"/>)}
  {variant==='rain'&&<g stroke="#b2c7ce" strokeOpacity=".4" strokeWidth="1.3">{Array.from({length:28},(_,i)=>{const x=24+(i*67)%480,y=20+(i*41)%230;return <path key={i} d={`m${x} ${y} -4 14`}/>;})}</g>}
  {variant==='forest'&&<g stroke="#87a59a" strokeWidth="2.5" fill="none">{[55,112,183].map((x,i)=><path key={x} d={`M${x} 235V${95+i*13}m-24 55 24-32 24 32m-32 3 8-15 32 42`}/>)}</g>}
  <path d="M34 0v280M0 207h520" stroke="#0e252e" strokeWidth="8" opacity=".65"/>
</svg>;}
