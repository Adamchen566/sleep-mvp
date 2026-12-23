# cover.py — B 站封面：16:9（1920×1080）和 4:3（1440×1080）。底图是片中 18 分 35 秒的场景（马灯点着，青螺岛那盏灯亮着），不带字幕和角标（index.html 的 COVER_T）。
# 用法：python cover.py   （先用 render.mjs --still 1115.51 出底图）
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'qa', 'stills', 't_1115.51.png')
SERIF = os.path.join(HERE, 'fonts', 'NotoSerifSC-VF.ttf')
SANS = os.path.join(HERE, 'fonts', 'NotoSansSC-VF.ttf')
CREAM, PINK = (239, 230, 212), (169, 195, 220)


def font(path, size, weight):
    f = ImageFont.truetype(path, size)
    try:
        f.set_variation_by_axes([weight])
    except Exception:
        pass
    return f


def compose(base, out, x0):
    W, H = base.size
    img = base.convert('RGBA')
    # 左边压暗，给大字留位置
    shade = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(shade)
    for x in range(W):
        a = max(0.0, 1 - x / (W * 0.62))
        d.line([(x, 0), (x, H)], fill=int(215 * a ** 1.3))
    img = Image.composite(Image.new('RGBA', (W, H), (6, 7, 10, 255)), img, shade)
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    g = ImageDraw.Draw(glow)
    t1, t2 = font(SERIF, 132, 700), font(SANS, 40, 500)
    lines = ['灯塔守护人的', '航海日志']
    y = 300
    for s in lines:
        g.text((x0, y), s, font=t1, fill=(0, 0, 0, 200))
        y += 168
    glow = glow.filter(ImageFilter.GaussianBlur(14))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)
    y = 300
    for s in lines:
        d.text((x0, y), s, font=t1, fill=CREAM)
        y += 168
    d.text((x0 + 4, y + 30), '睡前故事 · 28 分钟 · 海边的夜', font=t2, fill=PINK)
    d.text((x0 + 4, y + 96), 'AI 撰写 · AI 配音', font=font(SANS, 30, 400), fill=(241, 230, 210, 170))
    img.convert('RGB').save(out, quality=92)
    print(out, img.size)


base = Image.open(SRC).convert('RGB')
cover = base.copy()
os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
compose(cover, os.path.join(HERE, 'out', 'cover-16x9.jpg'), 110)
compose(cover.crop((300, 0, 1740, 1080)), os.path.join(HERE, 'out', 'cover-4x3.jpg'), 90)
