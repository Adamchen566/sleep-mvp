from pathlib import Path
import requests,json
from bs4 import BeautifulSoup
from expand_resources import BATCH,DATE,write_json
TOPICS=[
 ('astronomy','天文',['银河系里太阳的位置','星系由哪些东西组成'],'https://science.nasa.gov/universe/galaxies/','NASA','用空间层级引入太阳、银河与其它星系；避免未核对的最新恒星数量与碰撞时间。'),
 ('geography','地理',['河流为什么会弯曲','弯道怎样留下地形痕迹'],'https://www.usgs.gov/educational-resources/find-feature-meander','USGS','以河道外侧侵蚀、内侧沉积的入门解释展开；不能把简化模型当作每条河流的完整成因。'),
 ('psychology','心理学',['记忆怎样被保存和提取','短时记忆与工作记忆'],'https://openstax.org/books/psychology-2e/pages/8-1-how-memory-functions','OpenStax Psychology 2e','介绍编码、存储、提取，以及模型的适用范围；不做心理诊断、治疗或疗效承诺，避免引用页面中过时的病例数量。'),
 ('literature','文学',['十四行诗为什么是十四行','同一种诗体中的不同安排'],'https://www.poetryfoundation.org/education/glossary/sonnet','Poetry Foundation','讨论诗体形式与阅读节奏；不复制受版权保护的整首现代诗，不把特定格律说成所有语言中的共同硬规则。'),
 ('philosophy','哲学',['斯多葛思想的三个部分','古代哲学中的判断与行动'],'https://plato.stanford.edu/entries/stoicism/','Stanford Encyclopedia of Philosophy','以物理学、逻辑、伦理的关联介绍思想传统；明确历史观点和解释，不能包装为治疗焦虑的方法。'),
 ('art','艺术',['山水画中的观看方式','手卷怎样安排一段旅程'],'https://www.metmuseum.org/essays/landscape-painting-in-chinese-art','The Metropolitan Museum of Art','关注山水画的历史语境及观看；手卷话题另补专门馆藏说明后写稿，不把未核对的细节写成事实；只用事实，不搬运图片。'),
 ('culture','生活文化',['一片茶叶怎样进入日常生活','制茶技艺为什么也包括分享'],'https://ich.unesco.org/en/RL/traditional-tea-processing-techniques-and-associated-social-practices-in-china-01884','UNESCO ICH','介绍茶园、采摘、加工、饮用与分享的文化关系；不提出睡前饮茶建议或健康功效宣称。'),
]
def main():
 rows=[];folder=BATCH/'voice-topics';folder.mkdir(parents=True,exist_ok=True)
 for slug,zh,titles,url,publisher,note in TOPICS:
  item=dict(field=slug,field_zh=zh,planned_topics=titles,source_url=url,publisher=publisher,source_status='retrieval_pending',evidence_path='',status='选题及依据准备；尚非稿件或音频',body_path='',audio_path='',human_fact_review='not_performed',tts='deferred_supplier_not_selected')
  try:
   r=requests.get(url,timeout=35);r.raise_for_status();s=BeautifulSoup(r.content,'html.parser');title=s.h1.get_text(' ',strip=True) if s.h1 else s.title.get_text(' ',strip=True)
   assert len(s.get_text())>200
   # Private research snapshot; never included as app narration or redistributed article.
   evidence=folder/f'{slug}.source.html';evidence.write_bytes(r.content);item.update(source_status='official_page_retrieved_not_factchecked',source_title=title,evidence_path=evidence.relative_to(BATCH).as_posix())
  except Exception as e:item['retrieval_error']=str(e)
  text=f'# {zh}：人声选题资源卡\n\n日期：{DATE}\n\n拟准备两篇：\n'+''.join(f'- {t}\n' for t in titles)+f'\n依据：{publisher}，{url}\n\n检索状态：{item["source_status"]}\n\n内容方向与审核边界：{note}\n\n状态：只有选题卡及依据；没有把网页当成稿件或音频。源页面截图/HTML仅供内部核查，不授权搬运文章/图片。待独立撰稿、真人事实复核及TTS选型后制作音频。\n'
  (folder/f'{slug}.md').write_text(text,encoding='utf-8');item['topic_card_path']=f'voice-topics/{slug}.md';rows.append(item);print(slug,item['source_status'],flush=True)
 write_json(folder/'index.json',dict(date=DATE,items=rows,planned_topic_count=14,finished_script_count=0,audio_count=0))
if __name__=='__main__':main()
