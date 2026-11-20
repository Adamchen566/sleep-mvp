# 文档导航

日常从主工程 `D:\sleep\sleep-mvp\README.md` 开始。下面按工作目的查找；历史阶段审批材料保留在 .opc/stages，未因目录整理改写。

| 分类 | 文件 | 怎么用 |
| --- | --- | --- |
| 当前检查 | [首次内测准备状态](product/首次内测准备状态-20261116.md) | 2026-11-16 的要求和 11-20 的现状：已完成和未完成事项，安卓和 iOS 各自还差什么 |
| 上架 | [Google Play 上架](deployment/Google%20Play上架.md) | 注册开发者账号、创建应用、政策声明、数据安全表单、封闭测试、商店文案和图片 |
| 产品 | [首版内容推荐算法](product/首版内容推荐算法.md) | 首版在手机上运行的推荐规则，不调用 AI |
| 部署教程 | [国内云服务器部署](deployment/国内云服务器部署.md) | **当前路线**：买服务器、备案、安装、上传音频、打包发布、备份、验收。服务器已在腾讯云香港上线 |
| 旧盘点 | [MVP 规格完成度](product/MVP规格完成度-20261031.md) | 2026-10-31 按 1.4 核对的 37 条验收项；之后没有重新核对，只作对照 |
| 旧盘点 | [推荐内容就绪检查](product/推荐内容检查-20261029.md) | 2026-10-29 的接入量和推荐池；现在的数量见根 README |
| 产品 | [个性化推荐方案](product/个性化推荐方案.md) | 理解推荐目标、假设及迭代思路；实际接入状态看开发说明 |
| 内容制作 | [内容搜集与制作任务书](content/内容搜集与制作任务书.md) | 搜集/制作声音、准备来源和许可；加工工作区是 content-work |
| 人声配音 | [配音交接](../content-work/lectures/配音交接.md) | 81 篇文稿的配音进度、声音分配、批量命令和待试听段落 |
| 本地 TTS | [本地TTS环境](development/本地TTS环境.md) | Qwen3-TTS 的安装、显卡要求和重建方法 |
| 版本控制 | [版本控制说明](development/版本控制说明.md) | 版本号、分支、提交、LFS、发版流程、发布记录与回退 |
| GitHub 同步 | [个人私有仓库](development/GitHub私有仓库同步.md) | 上传范围、后续推送与换电脑恢复 |
| 开发运行 | [DeepSeek 推荐接入](development/DeepSeek推荐接入.md) | 首版不用这条通道，服务端代码保留但关闭；配置、调用限制、失败回退及真实验证状态 |
| 部署教程 | [家用 PC + 内网穿透 + 安卓 APK 内测部署](deployment/内网穿透内测部署.md) | 旧路线，已被国内云服务器部署取代；签名密钥一节仍然有效 |
| 分发运维 | [音频发布与应用更新](deployment/音频发布与应用更新.md) | 哪些声音随包、发布声音、发布新版本、数据库备份、注销账号 |
| iOS 账号 | [Apple 开发者账号开通](deployment/ios-cloud/Apple开发者账号开通.md) | 选账号类型、注册、身份验证、开通后要记下的信息 |
| iOS 云端构建 | [Codemagic 构建与 TestFlight 发布](deployment/ios-cloud/README.md) | Windows 开发、云端生成 iOS 工程、签名上传、内测分发与验收；含配置模板。还没做过签名构建；iOS 的平台 reopen 在 2026-11-20 暂缓 |
| 部署准备 | [家庭 PC 内测部署步骤](deployment/家庭PC内测部署步骤.md) | 旧路线，只作历史记录 |
| 调研 | [问卷报告说明](research/README.md) | 本地保存的原始问卷报告，保留隐私和原内容 |
| 设计参考 | [设计 v1.2](design-reference-v12/frontend-design.md) | 当前界面的视觉依据；原型能力不能冒充真实后台能力 |
| 实施历史 | [superpowers/plans](superpowers/plans) | 阶段内技术实施计划，不代替 OPC 审批和实际验证 |

素材有三层：content-work 是制作/证据；apps/client/public/content-test 是 App 实际接入资源；apps/client/src/data 是界面目录索引。没有加入后两者的新增制作内容不计作当前已上线内容。
