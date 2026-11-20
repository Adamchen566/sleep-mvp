# 当前交接摘要

2026-10-28 Australia/Sydney。主工程在本目录；00—05已批准，06 running。当前用户授权本地构建/测试及DeepSeek推荐少量真实验证；未授权购买、公开发布、联系他人或自动批准阶段。

最新界面依据C:/Users/20563/Documents/眠屿网页v1.2，已接入真实App：App.tsx转到BubbleApp.tsx，bubbles.css、BubbleStage.tsx、data/bubble-design.ts。旧单圆画面/三个底部导航已为历史，保存在stages/06/source-history。首页只有更多/白噪音两个按钮，默认雨/火/书，拖大小调音量，第二滑杆是类别偏好并同步；3轨/默认30分钟保留。源参考文件夹未覆盖。

35条音频注册（新27、旧8）、16篇可读稿件、6新配方；用户已直接批准全部新内容用于App测试，不能虚构人工听验/事实复核。账号/收藏/偏好同步、反馈、管理员加额用真实本机SQLite；没有通知推送。内测数据在data/sleep.db，凭据/用户数据不写交接。TTS暂缓；DeepSeek推荐代码已接，真实验证401，规则降级可用，尚无真实AI成功证据。

主预览http://localhost:5176/?preview=1，API4174；源码另外导出到C:/Users/20563/Documents/眠屿网页/已接入App源码（137文件，逐SHA256核对，不含数据库/密钥/依赖）。实际服务仍运行于本主工程。

验证：构建通过；35单元/服务、34新UI核心、12边界、83内容、14隔离账号/反馈检查通过，报告及截图在stages/06/evidence；详细说明stages/06/design-v12-build.md。核心脚本design-v12.py、design-v12-edge.py、content-v12.py、backend.py。旧测试入口已转当前实现。未跑完整30分钟/真机/Safari/APK，不冒充通过。

下一步：按用户选择继续AI推荐或TTS/原生主线，保持OPC逐阶段审核。最新视觉优先于旧入口显眼度和底部导航记录，详见policy.md。不要因原素材工作区仍写待审核而撤销当前用户批准测试的内容。

## 2026-10-28 22:30 更新（Claude Code会话，D:\sleep）

用户决定（原话见policy.md）：不面向iOS、只测安卓真机、接入DeepSeek、TTS稍等、填完06审批报告。DeepSeek推荐服务端/降级/上限已接入并新增tests/integration/recommendation.test.ts（共54项通过）；修复无偏好时规则全给ASMR。本机DEEPSEEK_API_KEY（用户级环境变量）被DeepSeek判401无效，真实AI推荐未验证，需用户更换。4174 API已重启为新代码（.tools/api.pid）。tools/android-build.mjs改为调用.\gradlew.bat（本机NoDefaultCurrentDirectoryInExePath=1），首个调试APK编译成功、未上真机。stages/06/approval.md已填写并通过check，尚未submit：等安卓真机测试与有效密钥后再提交。详见stages/06/recommendation-build.md与build.md。

## 2026-10-29 推荐续接

实际重新验证60项单元/服务、19项推荐浏览器检查与构建全部通过，见evidence/deepseek-unit-tests.json与deepseek-browser-checks.json。补全未知当前ID过滤、元数据/音频SHA缓存版本、并发/重启/额度/CSRF与慢响应保留新调整。未重复请求已知无效密钥。已恢复4174 API与5176预览，配置存在不代表供应商连通。文档docs/DeepSeek推荐接入.md、stages/06/deepseek-followup.md；按旧导出哈希安全更新源码副本，明细source-snapshot-deepseek-update.json。自动审批曾拦截主动读取用户级密钥的组合启动，改为无主动读密钥的普通启动成功。有效密钥仍是实际AI验证阻塞；不要在聊天收集密钥。不提交06或恢复其他动作。

## 2026-10-29 目录整理（当前唯一主工程）

迁移记录确认当前工作目录为D:/sleep；旧Codex目录与C:/Users/20563/Documents/眠屿网页/已接入App源码均为备份/快照。以后不要在旧目录继续开发。主入口README.md；docs按product/content/development/deployment/research分类；现有APK在releases/android/眠屿-debug.apk（原hash一致，未真机验证）。本次整理验证60项测试和构建通过，批准48份材料/运行105份文件哈希复核见maintenance/2026-10-29/verification.json。621MiB安装和包管理缓存及隔离测试数据库送Windows回收站，可恢复；安卓构建目录回收遇Windows权限错误，保留剩余缓存，未提权/改ACL。详见maintenance/2026-10-29/整理记录.md。部署仍跳过、06仍running、密钥401与TTS暂缓不变；当前推荐参考资料/画像存放问题为最近讨论，不据旧交接恢复其他动作。

## 2026-10-29 个人私有 GitHub

用户明确确认个人账号Adamchen566（不是学校号JiashaoC566）。已创建Adamchen566/sleep-mvp私有仓库，准备首次完整同步。纳入源码/文档/调研/OPC/素材/现有APK；密钥、真实数据库、工具依赖缓存排除。音频/APK用Git LFS；当前同步证据保存于maintenance/2026-10-29/github-private-sync或本机.tools，不据准备状态认定首次推送已成功。日常方法见docs/development/GitHub私有仓库同步.md；部署仍跳过、06未批准。

个人私有仓库首次完整推送已成功并验证：https://github.com/Adamchen566/sleep-mvp ，main，首个完整同步提交 af9529b8099c3fd7c0341b92db7d5ba3be356a4f；远端仍private，860份Git文件路径与本地一致，129个LFS对象约1.9GB上传成功，本地LFS完整性检查通过。上传最终出现一次本地pre-push钩子错误；保留标准LFS钩子、复核后重试成功，没有禁用钩子或重复上传素材。验证记录maintenance/2026-10-29/github-private-sync/first-sync-verification.json；随后文档提交也需核对远端HEAD一致。

## 2026-10-29 推荐内容就绪复核

实际App35条登记（新27/旧8），DS池26条13类，每类2条，6配方，16可读稿但0中文人声音频。新增工作区20音频（音乐10/environment8/ASMR2）未导入，另14选题无音频；当前推荐过滤拒绝environment/music，不能按复制文件就可推荐。独立47文件大小/SHA/ffprobe检查通过，13类实际服务离线偏好检查通过、一次重复对照0重合，供应商明确关闭、内存DB、0外部AI调用。不据此认定DeepSeek真实成功或助眠有效。结论：可继续声音组合内测，音乐/中文讲解完整推荐仍不足；优先接入已有资源及补有依据的特征标签。报告docs/product/推荐内容检查-20261029.md，工具tools/audit-recommendation-pool.mjs与audit-recommendation-content.py，证据stages/06/evidence/recommendation-content-*-20261029.json。TTS暂缓、部署跳过、06未批准。

## 2026-11-16 首次内测新要求（Claude Code 会话，D:\sleep）

用户最新要求及原话见 policy.md 和 changes/20261116-first-beta-ios-cloud。已在工作区完成、尚未提交：App 1.6（versionCode 7）；57 条循环声音随包，82 条人声按 SHA-256 从服务器下载；导入剩余 19 篇 60 分钟配音；本地内容推荐（docs/product/首版内容推荐算法.md），App 不再调用 /v1/recommendations；服务器打包工具 tools/make-server-bundle.mjs 和 docs/deployment/国内云服务器部署.md。验证：npm test 106 项、安卓单元测试 14 项通过；模拟器上覆盖升级、飞行模式首次打开出声、熄屏播放、人声与环境声混播、下载不了时退回环境声均通过；服务器包在本机演练通过。未验证：真实服务器、从服务器下载人声、安卓真机、任何 iOS 构建。当前 release APK 写的是旧隧道地址，不能分发。下一步等用户开通云服务器和 Apple 开发者账号：用新地址重打安卓包并真机验收，然后把人声下载移植到 Swift 并做 iOS 签名构建。06 仍 running，未提交审批。
