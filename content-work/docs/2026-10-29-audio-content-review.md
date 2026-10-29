# 声音与音乐素材整理实施计划

> 当前用户已指定单代理执行。当前会话直接完成采集、标签整理、审核入口及验证，不派发代理。

**Goal:** 在120条总目标下，先整理声音60、音乐20候选，人声40保留且TTS暂缓；真实文件与缺口分别报告。

**Architecture:** 既有目录保留，新增批次放在content-work/beta-audio-2026-10-29。统一目录及人工审核页面放在content-work/beta-120，导出器只接收明确人工审核记录，并复验文件哈希、许可证据和检测结果。

**Tech Stack:** Python、requests、BeautifulSoup、FFmpeg、JSON、独立HTML/JavaScript。

## 约束

- 不调用TTS，不付款、注册、联系作者或发布；不修改应用代码和正式catalog.json。
- 逐作品核对授权并保留原件、网页证据与哈希；不以合集标题作为逐作品授权。
- 短录音单列制作原料；不重复、变速或换格式凑数量。
- 所有人工听感初始未知；工具检测不代替试听。声音60内部旧细分6/30/24仍保留为覆盖参考，新增环境候选不消除长ASMR缺口。

## 步骤

- [ ] 运行tools/collect_beta_audio.py，追加24个声音、10个音乐独立文件，记录失败而非制造占位音频。
- [ ] 复用process_expansion.py处理新批次，完整保留时长，检测解码、峰值、响度、满幅样本。
- [ ] tools/build_beta_library.py聚合实际声音音乐；每项保存身份、分类、来源、授权、文件哈希、客观测量及未审核标签；另建40个人声保留位置。
- [ ] beta-120/审核台.html支持试听、逐项记录、浏览器保存、导入导出审核JSON；审核绑定试听文件哈希。
- [ ] tools/export_reviewed_audio.py校验审核完整性、实际哈希、许可证据、技术检测、短素材和重复源；输出待接入清单及未通过原因，不写App。
- [ ] 验证目录数量、链接/文件/证据存在、源文件去重、未审核导出为0、合格样本可导出、哈希篡改及不完整审核被拒绝；检查页面交互。
- [ ] 更新进度、使用说明和交接摘要，报告素材数与实际可接入数。

## 验证接口

审核记录格式：`{schema_version:1, reviews:[{content_id,distribution_sha256,reviewer,reviewed_at,decision,checks,labels,notes}]}`。
decision只能为approved/rejected/needs_work；通过时checks的full_listened、rights_checked、no_third_party_issue、audio_quality、classification、difference_checked、night_fit均须为true。labels记录has_vocals、brightness、energy、rhythm、scene及use_cases；未知值不能当已确认标签。

导出命令：`python content-work/tools/export_reviewed_audio.py --reviews <审核JSON路径> --out <输出目录>`。无人工文件时使用空审核模板，预期通过0项。任何文件版本改变都必须重审。
