"""Sound supplement batch: long replacements for short/rejected sound candidates. Run collect then process; never marks human approval."""
import sys
import expand_resources as collect

collect.BATCH=collect.ROOT/'sound-supplement-2026-10-29'
collect.MUSIC=[]
# (content_id, title, category, bigsoundbank slug, gap it addresses / review note)
ITEMS=[
 ('sound-fireplace-03','壁炉燃烧三','fire','fireplace-3-s2855','补长火声：现有两条火声均不足60秒；听爆裂瞬态'),
 ('sound-branch-fire-03','枝火燃烧三','fire','big-branching-fire-3-s0989','补长火声第二版；露天枝火，听爆裂'),
 ('sound-fireplace-04','壁炉燃烧四','fire','fireplace-4-s2856','火声备选'),
 ('sound-rain-roof-02','大雨落车顶','rain','big-rain-on-car-roof-s1294','发布者说明为#1293续段，可与现有车顶雨衔接成长段'),
 ('sound-rain-barrow-01','雨落水满推车','rain','rain-on-wheelbarrow-s1291','较长雨滴落水版本；与篷布条目听感差异待审'),
 ('sound-waves-beach-02','沙滩细浪远景','ocean','small-waves-and-beach-2-s1448','6分钟长海浪，10米距离，替换近距泡沫的破音风险'),
 ('sound-dellec-03','礁石海滩卵石','ocean','sea-of-the-beach-of-dellec-3-s2566','发布者注明Easy to loop，5分半'),
 ('sound-mountain-stream-01','山坡溪流长版','stream','mountain-stream-1-s2754','发布者注明远离道路、无鸟声，5分钟以上'),
 ('sound-mountain-stream-02','山坡溪流长版二','stream','mountain-stream-2-s2755','同地点第二段；差异待试听'),
 ('sound-night-meadow-01','夜间草地虫鸣','night','campaign-at-night-4-s1880','替换剔除的乡间背景/林缘：田蟋蟀、偶有蛙声，5分钟'),
 ('sound-wind-shrub-01','风过灌木','wind','wind-in-shrub-s0907','替换风过桅杆的啸叫风险；3分钟'),
 ('sound-wind-indoor-01','室内听风','wind','wind-from-inside-1-s1714','室内隔窗风暴声，听是否有撞击/卷帘声'),
 ('sound-house-room-01','安静室内底声','room','sound-atmosphere-in-a-house-s2458','发布者说明应极低音量使用；替代洗衣机等含人声底声'),
 ('sound-eurostar-tunnel-01','隧道中的列车','train','eurostar-car-in-a-tunnel-s0636','3.5分钟长交通底声；听有无广播'),
 ('sound-small-dam-01','小水坝落水','waterfall','small-dam-s0871','替换不足30秒的小瀑布'),
 ('asmr-purring-01','猫咪呼噜','purring','cat-purring-2-s0981','呼噜声近似ASMR/白噪底；2分钟'),
 ('asmr-purring-02','猫咪呼噜二','purring','cat-purring-3-s1010','第二只/第二段呼噜；差异待试听'),
 ('asmr-clock-01','机械钟滴答','clock','tic-tac-mechanical-alarm-clock-2-s2655','发布者注明Easy to loop；听有无闹铃'),
 ('asmr-newspaper-01','报纸翻页长段','pages','newspaper-page-s0669','1分40秒，补长翻页；与现有翻页短原料不同录音'),
 ('asmr-rainstick-01','雨棍','rainstick','rain-stick-s0464','自制雨棍多种摇法，可作ASMR/过渡声'),
]
collect.SOUNDS=ITEMS
if __name__=='__main__':
 if sys.argv[1:]==['process']:
  import process_expansion
  process_expansion.BATCH=collect.BATCH;process_expansion.main()
 else:collect.collect()
