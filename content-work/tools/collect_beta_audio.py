"""Additional real sources for the sound/music-first beta preparation."""
import expand_resources as collect
from pathlib import Path

collect.BATCH=collect.ROOT/'beta-audio-2026-10-29'
collect.MUSIC=[
 ('music-piano-02','静思钢琴','piano','mystical-piano','Indieteur','发布者标注instrumental/ambient；原曲可剪至1:35循环，但本批保留全曲，循环未验收'),
 ('music-ambient-02','沉思','ambient','contemplation-0','Joth','作者说明无突出旋律，以环境铺底为主；sad/melancholy是发布者标签，不等于适合所有夜间用户'),
 ('music-ambient-03','合成波四千','ambient','calm-ambient-1-synthwave-4k','cynicmusic','Ambient/New Age，实际节奏与助眠适配待试听'),
 ('music-ambient-04','合成波一万五','ambient','calm-ambient-2-synthwave-15k','cynicmusic','作者自己提醒含拨弦音色，重点检查突出的高频音符'),
 ('music-ambient-05','生命波','ambient','calm-ambient-3-lifewave-2k','cynicmusic','独立作品，不能用文件名证明与其他合成波作品听感差异'),
 ('music-chill-01','四分钟驰想','chill','hypnotic-chill-extended-4-minute-mix','待源页确认','标题是Hypnotic Chill；不宣称有催眠疗效'),
 ('music-classicalpop-01','古典流行器乐','classical_pop','classical-pop-instrumental','待源页确认','Classical Pop不等同传统古典录音；器乐声明待试听核验'),
 ('music-bells-01','清铃','bells','chilly-bells','待源页确认','钟铃方向，尖锐度、瞬态与节奏须试听'),
 ('music-jazzguitar-01','吉他小夜曲','jazz_guitar','serenade-guitar','Alex McCulloch / Pro Sensory','源页Jazz标签；未证实为现场原声演奏，保留作者署名'),
 ('music-bossa-01','小店波萨','bossa','bossa-shop-theme-in-low-fi-and-hd','待源页确认','只取同一作品的一版，不把Low-Fi与HD两种格式计作两首'),
]
env=[
 ('rain-puddle','雨落水洼','rain','rain-on-puddle-s1290'),
 ('rain-concrete','雨落水泥','rain','rain-on-concrete-s1289'),
 ('rain-glass','雨落车窗','rain','rain-on-car-windshield-s1295'),
 ('rain-roof','雨落车顶','rain','rain-on-car-roof-s1293'),
 ('rain-tarp','雨落篷布','rain','rain-on-plastic-tarpaulin-s1292'),
 ('night-after-rain','雨后夜晚','night','night-after-rain-s0621'),
 ('ocean-facing','面海细浪','ocean','small-waves-facing-the-ocean-s1046'),
 ('sea-waves','海浪起伏','ocean','sea-waves-s0698'),
 ('cave','洞穴水声','cave','cave-2-s2136'),
 ('countryside','乡间背景','countryside','countryside-s0097'),
 ('evening-birds','傍晚鸟声','birds','evening-birds-s1859'),
 ('night-birds','夜间鸟声','birds','birds-at-night-s0315'),
 ('forest-edge','林缘背景','forest','forest-on-the-edge-s0905'),
 ('dryer','烘干运转','machine','washing-machine-in-drying-mode-s0106'),
 ('washer','洗衣运转','machine','washing-machine-s0423'),
 ('boat-cabin','船舱前部','boat','boat-lower-deck-in-front-s0695'),
 ('mast-wind','风过桅杆','wind','masts-whistling-2-s2444'),
 ('train-cabin','列车车厢','train','eurostar-car-s0635'),
 ('rowing','缓慢划桨','rowing','rowing-slowly-s1514'),
 ('brook','细流背景','stream','brooklet-s0864'),
]
collect.SOUNDS=[('sound-'+cid+'-01',title,cat,slug,'发布者标题/描述线索；实际声音、可识别人声/音乐、动态与听感差异待审，不预设助眠合格') for cid,title,cat,slug in env]+[
 ('asmr-typewriter-01','机械打字','typing','typewriter-2-s2835','机械打字操作；可能有铃声，ASMR适配未证实'),
 ('asmr-cloth-02','另一段布料翻动','cloth','flag-in-the-wind-2-s1633','布料与风的边界待审；与第一段的听感差异须人工确认'),
 ('asmr-leaves-01','踏过落叶','leaves','feet-in-leaves-s0137','脚步与落叶摩擦的触感声音候选，未认定为轻柔或ASMR合格'),
 ('asmr-gravel-01','踏过碎石','gravel','footsteps-on-gravels-3-s3202','脚步碎石触感声音候选；较强瞬态风险，不作为默认助眠推荐'),
]
if __name__=='__main__':collect.collect()
