// The first screen: the orb of the native splash, the app name and the 知集软件出品 mark, painted by index.html before any script runs.
// The mark lives here rather than in the native splash: the Android 12+ system splash shows an icon only (its branding image is API 31+,
// is not in the androidx compat library this app uses, and cannot be an SVG), iOS would need its own storyboard, and the system splash
// is gone as soon as the web view draws. One web layer shows the same SVG on Android, iOS and the web.
// It stays long enough to read, then fades into the app; a tap skips it. Audio starts underneath as usual.
const SHOWN_MS=1400,FADE_MS=450;

export function dismissLaunch(){
  const layer=document.getElementById('launch');if(!layer)return;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;let leaving=false;
  const leave=()=>{if(leaving)return;leaving=true;layer.classList.add('leaving');setTimeout(()=>layer.remove(),reduce?0:FADE_MS);};
  // performance.now() counts from when the page started loading, so a slow start does not add to the wait.
  setTimeout(leave,Math.max(0,SHOWN_MS-performance.now()));
  layer.addEventListener('pointerdown',leave,{once:true});
}
