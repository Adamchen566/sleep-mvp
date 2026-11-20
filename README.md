# 眠屿 · MVP 工作入口

唯一主工程：`D:\sleep\sleep-mvp`。更新：2026-11-20。2026-11-20 起按六道关口（G0–G5）审批：G0–G2 由 00—05 的旧批准对应，当前在 G3（构建与质量，对应 06、07），还没提交审批；G4 内测和 G5 复盘未开始。交接摘要见 [.opc/summary.md](.opc/summary.md)，进度见[首次内测准备状态](docs/product/首次内测准备状态-20261116.md)，上架步骤见 [Google Play 上架](docs/deployment/Google%20Play上架.md)。App 版本 1.10（versionCode 11），版本和分支规则见[版本控制说明](docs/development/版本控制说明.md)。

个人私有仓库：https://github.com/Adamchen566/sleep-mvp 。[同步与恢复说明](docs/development/GitHub私有仓库同步.md)。服务器在腾讯云轻量香港，地址 `https://api.jiashao.tech`，部署和更新见[国内云服务器部署](docs/deployment/国内云服务器部署.md)。

## 日常怎么用

在此目录打开终端：

- `npm.cmd run dev`：启动本机网页与 API。通常访问 http://localhost:5173 ，API 为 127.0.0.1:4174。命令需持续运行；地址不代表服务已经启动。此前 5176 是审阅预览端口。
- `npm.cmd run build`：前后端类型检查并构建网页。
- `npm.cmd test`：单元/服务验证；模拟供应商测试不能证明真实 AI 推荐成功。
- `npm.cmd run android:sync`：构建安卓用的网页并同步到安卓工程。打包前先跑这一步。
- `npm.cmd run android:release`：自建分发版 APK（带检查更新）。`npm.cmd run android:store`：上架版 AAB 和 APK（不带检查更新）。`npm.cmd run android:debug`：调试 APK。现有的包见 [releases/android](releases/android/README.md)。
- `npm.cmd run server:bundle`：打服务端包，产出 `releases/server/mianyu-server.tar.gz`。

只有缺少依赖或需要重装时才执行 `npm.cmd ci`。不要把 .tools 的 JDK、外部 Android SDK/Gradle 缓存当成废文件；具体路径在 .tools/android-paths.json。

## 文件夹分别是什么

| 目录 | 内容与用法 |
| --- | --- |
| [docs](docs/README.md) | 按产品、内容、开发、部署、调研分类的说明；从这里找操作文档 |
| [releases](releases/README.md) | 本机打出的安装包、服务端包和商店素材；不代表已发布或真机验收通过 |
| [apps](apps/README.md) | 实际软件：client 是网页/安卓界面与播放，api 是账号、同步、推荐、反馈后台 |
| [packages](packages/README.md) | 两端共享的数据契约和播放/定时规则 |
| [content-work](content-work/README.md) | 素材原件、加工版本、许可、来源及待扩充内容；是制作工作区，不能整包当成可播目录 |
| [.opc](.opc/README.md) | 关口（G0–G5）和旧 00—10 阶段的材料、审批与验证证据；进度的依据，不是无用旧文档 |
| tests | 自动验证脚本：unit、integration、browser；不保存真实用户数据库 |
| tools | 启动、编译、导入素材、审计、源码快照等工具；一般通过上方命令或文档使用 |
| data | 真实运行数据库 sleep.db 及 WAL/SHM，保存账号、收藏、偏好、反馈、额度等；不手动删除 |
| .tools | 本机开发工具和可重建临时数据，隐藏目录；JDK/Python 等仍要保留 |
| node_modules | 已安装的程序依赖；不是业务代码，平时无需打开 |
| .migration | 迁到 D 盘的校验与恢复记录，保留用于追溯 |

根目录 package.json 是命令入口，package-lock.json 锁定依赖，.env.example 只有配置示例。真实密钥只放本机环境/.env，不能放入网页或 APK。

## MVP 材料从哪里看

- 想法与研究：[00 想法](.opc/stages/00/idea.md)、[01 研究](.opc/stages/01/research.md)。
- 产品取舍：[02 核心循环](.opc/stages/02/core-loop.md)、[03 MVP 范围](.opc/stages/03/mvp-scope.md)。
- 需求和架构：[04 规格](.opc/stages/04/spec.md)、[05 架构](.opc/stages/05/architecture.md)、[05 任务](.opc/stages/05/tasks.md)。
- 当前实际进度：[交接摘要](.opc/summary.md)和[用户决定记录](.opc/policy.md)。[06 构建记录](.opc/stages/06/build.md)和 [06 审批草稿](.opc/stages/06/approval.md)停在 2026-10-28，提交 G3 前要重写；05 的勾选计划和旧记录不代表最新完成情况。
- 最新前端设计依据：[设计 v1.2](docs/design-reference-v12/frontend-design.md)。旧版 UI 在 .opc/stages/06/source-history，不能据此回退当前界面。

## 当前能用与仍未完成

**能用的**（1.10）：气泡主页上多轨混音，手势调音量、暂停单个声音、长按背景加声音；5 到 240 分钟的睡眠定时；收藏和组合；账号同步；反馈和管理员加额；菜单里的“夜聊”（要登录，回复由 AI 生成，可举报）。首次打开先弹同意窗，同意前不发网络请求。App 内可注销账号。恢复码已取消，忘记密码由管理员手动重置。管理员先注册，再运行 `node tools/admin.mjs grant-admin 用户名`。

**内容**：App 目录共 131 条。循环声 49 条（自然 27、噪音 11、ASMR 11），其中 9 条随安装包，另外 40 条在服务器上，第一次用到时下载。人声 82 条（知识 45、故事 33、访谈 4），约 1.8 GB，全部从服务器下载。81 篇人声是 2026-11-04 用本地 Qwen3-TTS 配的，共约 1894 分钟，另有 1 条英语访谈。**82 条人声都没有人工试听，事实也没有人工复核。** 配音进度见[配音交接](content-work/lectures/配音交接.md)。content-work 是制作区，文件存在不等于已加入 App。

**推荐**：在手机上按规则完成，不调用 AI，见[首版内容推荐算法](docs/product/首版内容推荐算法.md)。服务端的 DeepSeek 通道保留但关闭。

**安装包**：分两个渠道，签名是同一把。自建分发版（`direct`）会自己检查更新；上架版（`play`）没有这个功能。2026-11-20 起包名是 `tech.jiashao.mianyu`，旧包名 `com.sleepmvp.app` 的 1.x 不能覆盖升级，要先卸载。

**还没做或没验证的**：

- 安卓真机：锁屏 30 分钟、来电和耳机打断、小米后台限制都没测，各版本只在模拟器上跑过。
- 服务器上发布给已装用户的版本仍是 1.7（旧包名）。1.9 没发布，1.10 的自建分发包还没打。
- iOS 没有任何构建。11-18 的平台 reopen 你在 11-20 决定暂缓，iOS 工作不计入 G3。
- 用户定制生成（REQ-07）和音色选择（REQ-15）没做，生成接口返回不可用且不扣额度。
- 5 人 × 7 晚的真人使用（并入 G4）没开始。
- Google Play：开发者账号已注册（2026-11-20），身份验证等 4 项待你完成；应用还没创建。

## 其他副本的用途

`C:/Users/20563/Documents/眠屿网页` 保存原始独立设计原型，其“已接入App源码”是导出快照；旧 Codex 工作目录是迁移备份。以后只在 `D:\sleep\sleep-mvp` 开发，避免几个目录分别修改。快照不包含真实密钥、数据库和完整开发环境。

本次整理和删除明细：[清理记录](.opc/maintenance/2026-10-29/整理记录.md)。
