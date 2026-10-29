import type {Content} from '@sleep/contracts';
import {importedAudio,importedRecipes} from './test-content.generated';
export {manuscripts} from './test-content.generated';
export const catalog:Content[]=[
  {id:'rain',title:'窗边的细雨',subtitle:'细密、均匀的雨声',kind:'nature',tags:['想放空','雨声'],assetUrl:'/audio/rain.wav',durationMs:23000,loop:true,color:'#6f9699',symbol:'rain',source:'本地合成 · 播放测试素材'},
  {id:'waves',title:'慢慢起伏的海',subtitle:'轻柔的海浪起伏',kind:'nature',tags:['想放空','海浪'],assetUrl:'/audio/waves.wav',durationMs:23000,loop:true,color:'#7098aa',symbol:'waves',source:'本地合成 · 播放测试素材'},
  {id:'forest',title:'林间的风',subtitle:'微风与远处的鸟鸣',kind:'nature',tags:['只听环境声','森林'],assetUrl:'/audio/forest.wav',durationMs:23000,loop:true,color:'#82a195',symbol:'forest',source:'本地合成 · 播放测试素材'},
  {id:'fire',title:'小小的篝火',subtitle:'柔和、细碎的燃烧声',kind:'nature',tags:['只听环境声','篝火'],assetUrl:'/audio/fire.wav',durationMs:23000,loop:true,color:'#c4a286',symbol:'fire',source:'本地合成 · 播放测试素材'},
  {id:'white',title:'白噪音',subtitle:'均匀铺开的宽频声音',kind:'noise',tags:['想放空','白噪音'],assetUrl:'/audio/white.wav',durationMs:23000,loop:true,color:'#b4bbc1',symbol:'noise',source:'本地合成 · 播放测试素材'},
  {id:'pink',title:'粉红噪音',subtitle:'略柔和的过滤噪声',kind:'noise',tags:['想放空','粉红噪音'],assetUrl:'/audio/pink.wav',durationMs:23000,loop:true,color:'#b19ea5',symbol:'noise',source:'本地合成 · 播放测试素材'},
  {id:'brown',title:'棕色噪音',subtitle:'更低沉的过滤噪声',kind:'noise',tags:['想放空','棕色噪音'],assetUrl:'/audio/brown.wav',durationMs:23000,loop:true,color:'#ad9f89',symbol:'noise',source:'本地合成 · 播放测试素材'},
  {id:'pages',title:'翻过一页',subtitle:'轻轻起落的纸面摩擦声',kind:'asmr',tags:['想放空','翻页'],assetUrl:'/audio/pages.wav',durationMs:23000,loop:true,color:'#bbaf93',symbol:'pages',source:'本地合成 · 播放测试素材'},
  ...importedAudio,
];
export const recipes=[
  {id:'rain-pages',name:'雨夜读书',description:'细雨与轻轻的翻页声',ids:['rain','pages']},
  {id:'waves-pink',name:'海边慢下来',description:'海浪与粉红噪音',ids:['waves','pink']},
  {id:'forest-brown',name:'林间安静处',description:'微风与低沉的棕色噪音',ids:['forest','brown']},
  ...importedRecipes,
];
export function recipeLayers(recipe:typeof recipes[number]){return 'layers' in recipe?recipe.layers:recipe.ids.map((id,index)=>({contentId:id,gain:index===0?.65:.35,loop:catalog.find(c=>c.id===id)?.loop??true}));}
