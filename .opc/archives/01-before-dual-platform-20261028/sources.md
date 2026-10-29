# 一手来源索引与限制

检索日期：2026-10-27（Australia/Sydney）。以下是简短摘要，来源自述不等于独立效果证据；未保存网页全文。

| 编号 | 来源 | 使用范围与限制 |
| --- | --- | --- |
| S1 | [小睡眠中国区 App Store](https://apps.apple.com/cn/app/id1194338569) | 开发者介绍与描述价格；未实际购买、安装或测试推荐效果。 |
| S2 | [潮汐官网](https://tide.fm/zh_CN/)、[故事页](https://tide.fm/zh_CN/sleepstory/) | 产品类别与内容入口；商店跳转抓取失败，订阅价格未知。 |
| S3 | [BetterSleep 官网](https://www.bettersleep.com/)、[较新 FAQ](https://www.bettersleep.com/support/en/articles/15602562-is-bettersleep-free) | 声音混合、故事与订阅。FAQ 标注 2026-06-23，说明 2025 年转订阅；旧帮助页免费描述冲突，排除旧报价。 |
| S4 | [Calm 内容说明](https://support.calm.com/hc/en-us/articles/360044707294-What-Free-Content-is-Available-on-the-Calm-App)、[调价说明](https://support.calm.com/hc/en-us/articles/37467219653915-Calm-App-Pricing-Update) | 免费部分及 Premium；未登录查询当前账号续费价。 |
| S5 | [Endel 官网](https://endel.io/) | 实时输入和自动选声景。促销漏斗直接页为空，不用搜索缓存促销金额代表常规价，未采用疗效宣传。 |
| S6 | [DreamWhisper 官网](https://dreamwhisper.app/) | 按主题、声音、时长生成并朗读，背景音及定时；订阅金额未核实，未试听。 |
| S7 | [Noctuary 官网](https://noctuary.ai/) | 功能、官网 AUD 报价、每月生成额度和平台入口；未安装或结算。 |
| S8 | [Apple 背景音](https://support.apple.com/zh-cn/109346) | 设备内置环境声替代；不据此声称治疗效果。 |
| S9 | [腾讯云 TTS 计费](https://cloud.tencent.com/document/product/1073/34112) | 页面标注 2026-10-26 更新；只用长文本大模型音色首档后付费举例，未套用其他接口免费额度。 |

平台 P1–P8 见 platform-analysis.md。微信官方页经浏览工具抓取失败后，通过 HTTP 客户端获取 gzip 响应并解压读取 HTML；Apple 播放配置正文通过官方 Markdown 实际读取。未以非官方镜像作为最终技术依据。

检索覆盖中文睡眠产品、综合内容、自适应声景、AI 故事、系统替代、语音费用、四端播放和发行条件。未做市场规模估算、医学效果研究、全量竞品普查或竞品可用性测试。没有用户访谈、留存、转化、真实付款、音质和锁屏实测证据。


## 2026-10-28 新一轮竞品复核

依据已重新批准的 00，实际打开并读取小睡眠中国区商店介绍、潮汐官网和故事页、Endel官网、DreamWhisper官网、BetterSleep官网及较新订阅FAQ。具体URL、使用事实和未核实项见 competitor-review.md。潮汐声音场景链接一次抓取失败，不推断产品能力缺失。

这是官方自述桌面证据，无竞品安装/试听/推荐测试；未将疗效、排名、用户量或收费模式当作本项目需求/盈利证据。问卷用户自报目前2份，本轮未读取答卷。


## 2026-10-28 内容和成本复核

实际读取 DeepSeek 官方定价（https://api-docs.deepseek.com/zh-cn/quick_start/pricing/）、腾讯云 TTS（https://cloud.tencent.com/document/product/1073/34112）、Freesound FAQ/API条款（https://freesound.org/help/faq/ 与 https://freesound.org/help/tos_api/）、CC0（https://creativecommons.org/publicdomain/zero/1.0/）、Pixabay许可摘要（https://pixabay.com/service/license-summary/）。具体费率、计量假设和限制见 content-cost-feasibility.md。只做公开资料读取和算术核对，未采用搜索结果中的仿冒域名或第三方报价。


## 2026-10-28 平台和部署条件复核

本轮实际读取 Android Media3、MDN 自动播放与后台策略、微信后台音频/配置/网络官方文档、工信部备案通知及腾讯云官方备案问题。链接及访问方法见 platform-feasibility.md。微信网络文档包括云托管免配置通讯域名的特定通路；未断言所有场景都需要自购域名。未能取得个人类目完整官方清单，不使用第三方镜像断定本项目资格。没有登录账号或实际部署/测试。
