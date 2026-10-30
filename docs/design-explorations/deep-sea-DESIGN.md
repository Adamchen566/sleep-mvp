---
version: alpha
name: 眠屿 · 深海萤光
description: 睡前收听 App 的深色界面规范。把“入睡”比作慢慢沉入深海：深海蓝到深渊黑的纵向渐变，缓慢上浮的萤光微粒，柔和发光的薄荷色光球代表声音；细体衬线标题、单一薄荷色药丸主按钮。源自 awesome-design-md 中 ElevenLabs DESIGN.md 的“柔和光球 + 300 衬线 + 单一药丸 CTA”，为夜间场景反转为深色。

colors:
  sea: "#0a2330"          # 页面渐变顶部
  deep: "#061620"         # 页面渐变中部
  abyss: "#03080b"        # 页面渐变底部 / 极暗模式
  reef: "#0f2f3d"         # 提示条底色
  mint: "#a7e5d3"         # 唯一强调色：主按钮、选中、进度
  mint-deep: "#4fae98"    # 光球暗部
  on-mint: "#06231d"      # 薄荷色上的文字
  foam: "#e9f6f2"         # 主文字
  soft: "#8aa3ad"         # 次要文字
  faint: "#5b7480"        # 提示 / 禁用
  sky: "#a8c8e8"          # 声音类别：水（雨、海）
  lavender: "#c8b8e0"     # 声音类别：噪音
  kelp: "#6fa8a0"         # 声音类别：森林
  sand: "#d9cba3"         # 声音类别：ASMR
  coral: "#f4c5a8"        # 提醒（替代红色）；也用于篝火
  hairline: "rgba(167,229,211,.12)"
  hairline-strong: "rgba(167,229,211,.24)"
  glass: "rgba(10,35,48,.55)"
  glass-strong: "rgba(13,44,58,.82)"

typography:
  display-xl: { fontFamily: "Noto Serif SC, Songti SC, serif", fontSize: 30px, fontWeight: 300, lineHeight: 1.3 }
  display-lg: { fontFamily: "Noto Serif SC, Songti SC, serif", fontSize: 24px, fontWeight: 300, lineHeight: 1.3 }
  display-md: { fontFamily: "Noto Serif SC, Songti SC, serif", fontSize: 20px, fontWeight: 300, lineHeight: 1.35 }
  timer:      { fontFamily: "Noto Serif SC, Songti SC, serif", fontSize: 54px, fontWeight: 300, lineHeight: 1.1 }
  reading:    { fontFamily: "Noto Serif SC, Songti SC, serif", fontSize: 18px, fontWeight: 300, lineHeight: 2.1 }
  button:     { fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei UI, sans-serif", fontSize: 15px, fontWeight: 500 }
  body:       { fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei UI, sans-serif", fontSize: 12.5px, fontWeight: 400, lineHeight: 1.7 }
  caption:    { fontFamily: "Inter, Noto Sans SC, PingFang SC, Microsoft YaHei UI, sans-serif", fontSize: 11.5px, fontWeight: 400 }

rounded:
  sm: 12px
  md: 16px     # 输入框、提示条
  lg: 20px     # 列表组、声音格子
  xl: 24px     # 卡片
  sheet: 30px  # 底部面板顶角
  full: 9999px # 按钮、标签、光球

spacing: { xs: 4px, sm: 8px, md: 12px, base: 16px, lg: 20px, xl: 24px, page-x: 22px }

components:
  button-primary: { background: "{colors.mint}", color: "{colors.on-mint}", height: 50px, rounded: "{rounded.full}", shadow: "0 0 30px -6px rgba(167,229,211,.6)" }
  button-ghost:   { background: transparent, border: "1px solid {colors.hairline-strong}", color: "{colors.foam}", height: 50px, rounded: "{rounded.full}" }
  icon-circle:    { size: 50px, border: "1px solid {colors.hairline-strong}", rounded: "{rounded.full}" }
  chip:           { border: "1px solid {colors.hairline}", color: "{colors.soft}", rounded: "{rounded.full}", selected: { background: "{colors.mint}", color: "{colors.on-mint}" } }
  segmented:      { background: "rgba(6,22,32,.7)", rounded: "{rounded.full}", selected: { background: "rgba(167,229,211,.16)" } }
  card-glass:     { background: "{colors.glass}", border: "1px solid {colors.hairline}", rounded: "{rounded.xl}", backdropBlur: 16px, padding: 18px }
  sheet:          { background: "{colors.glass-strong}", rounded: "{rounded.sheet} {rounded.sheet} 0 0", scrim: "rgba(2,6,9,.62)" }
  slider:         { track: 4px, fill: "{colors.mint}", thumb: "20px {colors.foam} + 4px mint halo" }
  sound-orb:      { gradient: "radial at 34% 28%: white → category color 50% → category deep", glow: "0 0 34px -6px category color" }
  toast:          { background: "rgba(15,47,61,.95)", rounded: "{rounded.md}", icon: "{colors.mint} or {colors.coral}" }
---

# 眠屿 · 深海萤光 DESIGN.md

## Overview

入睡被比作慢慢沉入深海。页面背景是一条从海蓝 `{colors.sea}` 经 `{colors.deep}` 落到深渊 `{colors.abyss}` 的纵向渐变，十来颗薄荷色萤光微粒从底部缓缓上浮（10–20 秒一趟，透明度不超过 0.75）。

界面里的“东西”只有三类：
1. **声音 = 光球**。光球的直径只表示音量，颜色只表示声音类别。
2. **文字**：细体衬线标题，无衬线正文。
3. **一个主按钮**：每屏只有一枚薄荷色药丸。

## Colors

- **Mint** 是唯一的强调色：主按钮、已选状态、进度、“AI 推荐”徽标。不要用它铺大面积背景。
- **类别色**（sky / lavender / kelp / sand / coral）只用于光球和类别小圆点，不用于按钮或文字。
- **不使用红色。** 错误和提醒用 `{colors.coral}` 加平静的措辞，例如“最多 3 种声音，先移出一种。”
- 时间越晚越暗：收听页和文稿页可以切到 `abyss` 底；极暗模式只留一颗微光球和剩余时间。

## Typography

- 标题、时间数字、文稿正文用 Noto Serif SC 300。**不要加粗标题。**
- 按钮 500，正文 400。正文默认 12.5px，`{colors.soft}`。
- 文稿阅读页 18px、行高 2.1。已读部分降到 30% 不透明度，当前段落为 foam 色并带一层微弱的薄荷色光晕。

## Layout

- 手机两侧边距 22px。首页结构为：问候 → 大标题 → 今晚状态（4 颗光球）→ 推荐卡片（贴底）。
- 底部面板（定时、单个声音设置、更多菜单）从下往上弹出：30px 顶角，上方盖一层模糊遮罩。
- 点击区域 ≥ 44px；推荐卡片和光球区域优先满足单手拇指可达。

## Components

见 frontmatter。主要形态：
- **推荐卡片**：薄荷色 AI 徽标 + 类型·时长、24px 衬线标题、两行推荐理由，下方是主按钮“开始收听”和圆形“换一个”。
- **今晚状态**：四颗 46px 光球加文字。选中的光球亮起并外发光，未选中的降到 35% 不透明度。
- **混音**：光球直径 = 70 + 音量（px），最多 3 层。下方玻璃卡里放滑杆，作为精确调节和无障碍入口。
- **定时**：15 / 30 / 60 / 不定时四个大格子；“结束前 30 秒渐弱”和“播完当前再停”两个开关。
- **收听进度**：正弦波，越往后振幅越小；左侧实线表示已播放，右侧虚淡表示未播放，当前位置用一个发光点标出。

## Do / Don't

- ✅ 每屏只用一枚薄荷色药丸主按钮。
- ✅ 光球大小只表示音量，颜色只表示类别。
- ✅ AI 生成的文稿如实标注“AI 生成文稿 · 暂无人声”。
- ✅ 次日评价一次点击、可跳过，不挡播放。
- ❌ 不在首页放推荐流、货架或营销内容。
- ❌ 不用红色，不使用闪烁或快速动画（萤光微粒上浮一趟 ≥ 10 秒）。
- ❌ 不把播放时长当作“已入睡”或健康改善来宣传。

## Responsive

- 小于 420px 宽：手机内边距收到 18px，横向滚动的标签条随边距对齐。
- 平板 / 网页：内容区最大 480px 居中，背景渐变与微粒铺满全屏。
