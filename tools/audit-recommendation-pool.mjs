import {createApplication} from '../apps/api/src/app.ts';
import {readFileSync,writeFileSync} from 'node:fs';
const manifest=JSON.parse(readFileSync('apps/client/public/content-test/catalog.json','utf8'));
const candidates=manifest.assets.filter(x=>['nature','noise','asmr'].includes(x.kind)&&!x.manualOnly&&x.approval?.status==='user_approved_for_app_test');
const categories=[...new Set(candidates.map(x=>x.kind+'/'+x.category))];
const api=createApplication({databasePath:':memory:',production:false,recommendation:{enabled:false,apiKey:'',model:'deepseek-flash'}});
try {
 const base={weights:{},favorites:[],current:[],recentIds:[]};
 const cold=await api.recommendation.recommend('content-audit',{...base,requestId:'audit-cold-start'});
 const cases=[];
 for(const category of categories){const result=await api.recommendation.recommend('content-audit',{...base,weights:{[category]:95},requestId:'audit-'+category.replaceAll('/','-')});const keys=result.layers.map(l=>{const c=candidates.find(c=>c.id===l.contentId);return c?.kind+'/'+c?.category;});cases.push({category,source:result.source,layers:result.layers.map(l=>l.contentId),highest_preference_included:keys.includes(category),all_ids_playable:result.layers.every(l=>candidates.some(c=>c.id===l.contentId)),unique_categories:new Set(keys).size===keys.length});}
 const repeated=await api.recommendation.recommend('content-audit',{...base,recentIds:cold.layers.map(l=>l.contentId),requestId:'audit-repeat-avoidance'});
 const report={provider_calls:0,provider_explicitly_disabled:true,database:':memory:',service_status:api.recommendation.status(),cold_start:cold,preference_cases:cases,repeat_avoidance:{previous:cold.layers.map(l=>l.contentId),next:repeated.layers.map(l=>l.contentId),overlap:repeated.layers.filter(l=>cold.layers.some(x=>x.contentId===l.contentId)).length}};
 writeFileSync('.opc/stages/06/evidence/recommendation-content-service-probe-20261029.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({candidate_count:report.service_status.availableCandidates,categories:categories.length,preference_cases:cases.length,passed:cases.every(x=>x.highest_preference_included&&x.all_ids_playable&&x.unique_categories),cold_start:cold.layers.map(l=>l.contentId),repeat_overlap:report.repeat_avoidance.overlap,provider_calls:0}));
} finally {await api.app.close();}
