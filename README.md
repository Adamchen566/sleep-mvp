# 眠屿 · MVP 工作入口

唯一主工程：`D:\sleep\sleep-mvp`。更新：2026-11-16。00—05 已批准，当前 06 构建中，07—10 未开始。首次内测的最新要求（含 iOS、云服务器、环境声随包、首版不用 AI 推荐）见[范围变更记录](.opc/changes/20261116-first-beta-ios-cloud/change-request.md)，进度见[首次内测准备状态](docs/product/首次内测准备状态-20261116.md)。App 版本 1.6（versionCode 7），版本和分支规则见[版本控制说明](docs/development/版本控制说明.md)。

个人私有仓库：https://github.com/Adamchen566/sleep-mvp 。[同步与恢复说明](docs/development/GitHub私有仓库同步.md)。这是源码/素材备份，网页与API仍在本地运行。

## 日常怎么用

在此目录打开终端：

- `npm.cmd run dev`：启动本机网页与 API。通常访问 http://localhost:5173 ，API 为 127.0.0.1:4174。命令需持续运行；地址不代表服务已经启动。此前 5176 是审阅预览端口。
- `npm.cmd run build`：前后端类型检查并构建网页。
- `npm.cmd test`：单元/服务验证；模拟供应商测试不能证明真实 AI 推荐成功。
- `npm.cmd run android:debug`：使用本机已配置 Android 工具重新编译调试 APK；当前已有包见 [releases/android](releases/android/README.md)。

只有缺少依赖或需要重装时才执行 `npm.cmd ci`。不要把 .tools 的 JDK、外部 Android SDK/Gradle 缓存当成废文件；具体路径在 .tools/android-paths.json。

## 文件夹分别是什么

| 目录 | 内容与用法 |
| --- | --- |
| [docs](docs/README.md) | 按产品、内容、开发、部署、调研分类的说明；从这里找操作文档 |
| [releases](releases/README.md) | 方便找到现有调试 APK；不是已发布或真机验收通过的版本 |
| [apps](apps/README.md) | 实际软件：client 是网页/安卓界面与播放，api 是账号、同步、推荐、反馈后台 |
| [packages](packages/README.md) | 两端共享的数据契约和播放/定时规则 |
| [content-work](content-work/README.md) | 素材原件、加工版本、许可、来源及待扩充内容；是制作工作区，不能整包当成可播目录 |
| [.opc](.opc/README.md) | 00—10 阶段材料、审批与验证证据；阶段进度的依据，不是无用旧文档 |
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
- 当前实际进度：[06 构建记录](.opc/stages/06/build.md)、[06 审批草稿](.opc/stages/06/approval.md)。05 的勾选计划和旧记录不代表最新完成情况。
- 最新前端设计依据：[设计 v1.2](docs/design-reference-v12/frontend-design.md)。旧版 UI 在 .opc/stages/06/source-history，不能据此回退当前界面。

## 当前能用与仍未完成

已接入真实声音、3 轨混音、定时、收藏/组合、网页账号同步、反馈/管理员加额和推荐失败回退。注册会发放一次恢复码。管理员先注册，再运行 `node tools/admin.mjs grant-admin 用户名`，刷新后在账号入口处理反馈。

人声内容：`content-work/lectures` 里有 81 篇文稿，2026-11-04 已用本地 Qwen3-TTS 全部配完，共约 1894 分钟，成品 MP3 都在 Git LFS 里。81 篇已全部导入 App（1.6）。全部没有人工试听，事实也没有人工复核。进度和用法见[配音交接](content-work/lectures/配音交接.md)。content-work 是制作区，文件存在不等于已加入 App。

首版推荐在手机上完成，不调用 AI，见[首版内容推荐算法](docs/product/首版内容推荐算法.md)；服务端的 DeepSeek 通道保留但关闭，留给以后的“按账号接入个人 API”。自然声、噪音和 ASMR 共 57 条随安装包提供，82 条人声从服务器下载。服务器准备从墨尔本家用电脑迁到国内云，步骤见[国内云服务器部署](docs/deployment/国内云服务器部署.md)。App 内的故事生成接口仍返回不可用且不扣额度。1.6 只在模拟器上验证过，真机锁屏和从真实服务器下载人声还没验证。不能把 localhost 链接发给外部测试者。

## 其他副本的用途

`C:/Users/20563/Documents/眠屿网页` 保存原始独立设计原型，其“已接入App源码”是导出快照；旧 Codex 工作目录是迁移备份。以后只在 `D:\sleep\sleep-mvp` 开发，避免几个目录分别修改。快照不包含真实密钥、数据库和完整开发环境。

本次整理和删除明细：[清理记录](.opc/maintenance/2026-10-29/整理记录.md)。
