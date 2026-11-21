"""Deterministic portrait motion graphics using current product captures + Blender art."""
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from pathlib import Path
import numpy as np,math,random,json,sys
R=Path(__file__).resolve().parent; A=R/'assets'; F=R/'frames';F.mkdir(exist_ok=True)
W,H=1080,1920;FPS=30
MINT=(167,229,211);WHITE=(233,246,242);SOFT=(138,163,173)
def font(n,serif=False):return ImageFont.truetype('C:/Windows/Fonts/simsun.ttc' if serif else 'C:/Windows/Fonts/msyh.ttc',n)
def text(im,xy,s,size=40,color=WHITE,center=False,serif=False):
 d=ImageDraw.Draw(im);f=font(size,serif)
 if center:xy=(xy[0]-d.textlength(s,font=f)/2,xy[1])
 d.text(xy,s,font=f,fill=color,stroke_width=0)
def line(im,y,s,size=40,color=WHITE,serif=False):text(im,(540,y),s,size,color,True,serif)
yy,xx=np.mgrid[0:H,0:W];top=np.array([10,35,48]);bot=np.array([3,8,11]);v=np.clip(yy/H,0,1)[...,None]
bg=top*(1-v)+bot*v
glow=np.exp(-(((xx-560)/650)**2+((yy-920)/650)**2))*1.4
bg=np.uint8(np.clip(bg+glow[...,None]*np.array([3,14,15]),0,255));BASE=Image.fromarray(bg,'RGB').convert('RGBA')
random.seed(25);parts=[(random.randrange(40,1040),random.randrange(120,1810),random.uniform(.8,2),random.randrange(25,85)) for _ in range(36)]
orbs=Image.open(A/'orbs.png').convert('RGBA')
screens={n:Image.open(A/(n+'.png')).convert('RGBA') for n in ['01-interests','02-home','03-recommendation','04-adjust','05-timer']}
chapters=[
 dict(start=0,end=5,kind='intro'),
 dict(start=5,end=11,kind='phone',screen='01-interests',title=['告诉眠屿，','今晚的你。'],sub='今晚状态 × 声音偏好',num='01'),
 dict(start=11,end=19,kind='phone',screen='03-recommendation',title=['AI，为此刻的你','推荐一组声景。'],sub='从你的偏好出发，为今晚组合',num='02'),
 dict(start=19,end=22.5,kind='phone',screen='04-adjust',title=['推荐之后，','也听你的。'],sub='轻轻微调，找到舒服的音量',num='03'),
 dict(start=22.5,end=25,kind='phone',screen='05-timer',title=['时间到了，','让声音慢慢淡去。'],sub='睡眠定时 · 安静收尾',num='04'),
 dict(start=25,end=30,kind='outro')]
def base(t):
 im=BASE.copy();d=ImageDraw.Draw(im)
 for x,y,r,a in parts:
  y=(y-t*(5+r*2))%1800+60;alpha=int(a*(.6+.4*math.sin(t*.7+x)))
  d.ellipse((x-r,y-r,x+r,y+r),fill=(*MINT,alpha))
 # Brand orb and understated running identity.
 d.ellipse((78,88,100,110),fill=MINT);text(im,(117,72),'眠屿',38,serif=True)
 text(im,(800,83),'产品概念演示',23,SOFT)
 d.line((78,142,1002,142),fill=(167,229,211,28),width=1)
 return im
def phone(im,key,y,scale):
 w=int(602*scale);h=round(w*844/390);x=(W-w)//2
 shadow=Image.new('RGBA',(W,H));sd=ImageDraw.Draw(shadow);sd.rounded_rectangle((x-12,y-10,x+w+12,y+h+14),radius=54,fill=(0,0,0,180));shadow=shadow.filter(ImageFilter.GaussianBlur(30));im.alpha_composite(shadow)
 shot=screens[key].resize((w,h),Image.Resampling.LANCZOS)
 mask=Image.new('L',(w,h));ImageDraw.Draw(mask).rounded_rectangle((0,0,w-1,h-1),radius=36,fill=255);shot.putalpha(mask);im.alpha_composite(shot,(x,int(y)))
 d=ImageDraw.Draw(im);d.rounded_rectangle((x-3,y-3,x+w+3,y+h+3),radius=40,outline=(167,229,211,90),width=2)
def scene(c,t):
 im=base(t);u=max(0,min(1,(t-c['start'])/(c['end']-c['start'])))
 if c['kind']=='intro':
  text(im,(80,230),'为每一种夜晚，找到一种声音',29,MINT)
  text(im,(80,330),'夜深了，',78,serif=True);text(im,(80,445),'脑海还停不下来？',78,serif=True)
  art=orbs.resize((1080,1080),Image.Resampling.LANCZOS);im.alpha_composite(art,(0,int(660+12*math.sin(t*.6))))
  line(im,1610,'AI 声景推荐',38,MINT)
  line(im,1680,'从今晚的状态，走向适合你的声音。',31,SOFT)
 elif c['kind']=='outro':
  line(im,295,'眠屿',138,WHITE,True);line(im,492,'AI 声景推荐',34,MINT)
  art=orbs.resize((900,900),Image.Resampling.LANCZOS);im.alpha_composite(art,(90,int(640+9*math.sin(t))))
  line(im,1570,'把夜晚，交给懂你的声音。',46,WHITE,True)
  line(im,1660,'今晚，从你开始。',30,SOFT)
  d=ImageDraw.Draw(im);d.rounded_rectangle((380,1740,700,1816),radius=38,fill=(*MINT,255));line(im,1754,'认识眠屿',28,(6,35,29))
 else:
  text(im,(80,187),c['num']+' / 眠屿之夜',24,MINT)
  for i,s in enumerate(c['title']):text(im,(80,239+i*78),s,62,WHITE,serif=True)
  text(im,(82,405),c['sub'],27,SOFT)
  phone(im,c['screen'],492-12*u,1+.012*u)
 # Quiet waveform across the footer, movement tied to time.
 d=ImageDraw.Draw(im)
 for j in range(41):
  x=340+j*10;h=4+12*(.5+.5*math.sin(j*.6+t*2))**2
  d.line((x,1854-h,x,1854+h),fill=(*MINT,110),width=3)
 return im.convert('RGB')
def frame(t):
 idx=next((i for i,c in enumerate(chapters) if c['start']<=t<c['end']),5);im=scene(chapters[idx],t)
 if idx>0 and t-chapters[idx]['start']<.5:
  u=(t-chapters[idx]['start'])/.5;u=u*u*(3-2*u)
  im=Image.blend(scene(chapters[idx-1],t),im,u)
 if t<.65:im=Image.blend(Image.new('RGB',(W,H),(3,8,11)),im,t/.65)
 if t>29.4:im=Image.blend(im,Image.new('RGB',(W,H),(3,8,11)),(t-29.4)/.6)
 return im
if '--preview' in sys.argv:
 thumbs=[]
 for t in [2.5,7.5,14,20.5,23.5,27]:
  im=frame(t);im.save(A/f'preview-{t}.jpg',quality=92);thumbs.append(im.resize((270,480)))
 board=Image.new('RGB',(1620,480));[board.paste(im,(i*270,0)) for i,im in enumerate(thumbs)];board.save(R/'分镜预览.jpg',quality=93)
else:
 for i in range(900):
  frame(i/FPS).save(F/f'{i+1:04d}.jpg',quality=91,subsampling=0)
  if i%90==0:print(f'{i}/900',flush=True)
 frame(14).save(R/'封面.jpg',quality=95)
