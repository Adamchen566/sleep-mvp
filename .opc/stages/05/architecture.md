# 05 · 架构与计划 · architecture.md

## 技术选择与理由

版本05-v1，2026-10-28（Australia/Sydney），供本阶段审核。基于已批准04-v1；本稿是技术方案，不是已运行产品。用户明确“这一步先不确定声音模型,继续”，故本阶段保留语音适配接口，把供应商选择、音色试听和生成时延实测设为06的接入检查点；不把它们写成已验证。

推荐共享React + TypeScript界面，用Vite构建网页，通过Capacitor封装Android APK；安卓媒体服务使用Kotlin + Media3。后端为Node.js + Fastify单服务与SQLite，数据库保存任务状态，初期一个工作进程取任务，不引入Redis、微服务或多区域部署。

| 方案 | 适合之处 | 额外工作/限制 | 本次判断 |
| --- | --- | --- | --- |
| React + Capacitor + 原生音频服务 | 网页和APK共用界面及业务契约；本机已有Node | 仍需安卓工具链和原生音频代码，网页后台另测 | 推荐，先验证播放再投入其余模块 |
| Flutter + 音频插件 | 安卓与网页可共享较多代码 | 本机未有Flutter/Dart，浏览器后台和混音也需实测 | 保留为播放验证失败时重新比较的替代，不同时维护两套 |
| 纯网页/PWA | 工具与打包负担较小 | 无法据此保证系统后台行为，且不满足已定APK交付 | 不作为完整首版替代 |

公开注册表检查得到的候选版本：React/React DOM19.3.1、Vite8.3.5、TypeScript7.0.2、Capacitor8.5.3、Fastify5.12.7、better-sqlite3 13.0.3、ws8.22.0、Vitest5.0.5、Media3 1.11.1。仅是候选；06安装时按所选版本元数据验证、锁定package-lock和Gradle依赖。不得将未经安装的组合称作兼容性已通过。已有Node24.16.0满足候选包声明的Node版本下限，尚未进行整套构建。

Android按Capacitor8文档采用minSdk24、compile/target36作为构建基线；新模板及实际Media3依赖若要求调整，先核对，不静默缩减承诺支持的设备。用户提供测试手机为“小米17pro”，具体系统、WebView、浏览器及权限状态待设备测试记录。Windows现有Java命令为11，安卓SDK未发现；拟在可写E盘项目.tools中配置JDK21及Android命令行SDK，Gradle用项目wrapper；正式安装与许可接受在06按实际授权执行。本次未安装。

## 组件与数据流

```mermaid
flowchart LR
  U[共享首页/播放/收藏/生成/反馈界面] --> W[网页音频适配器]
  U --> A[安卓原生音频桥接]
  A --> M[后台媒体服务/最多3轨/定时]
  U --> B[统一业务API]
  B --> D[(SQLite)]
  B --> F[有权限检查的音频文件服务]
  D --> J[持久任务工作进程]
  J --> L[DeepSeek文本适配器]
  J --> T[尚未选定的TTS适配器]
  J --> F
```

### 播放、混音与定时

共用命令/状态契约，实际播放由平台适配器负责。网页只创建一个AudioContext，每轨独立GainNode，经主增益与限幅输出；通过MediaSession接系统播放/暂停。普通模式使用媒体元素接音频图；连续循环素材可使用解码缓冲，均需在第一切片核对内存与接缝。安卓的三个ExoPlayer属于MediaSessionService，由一个混音控制器协调系统音频焦点、独立音量与中断，系统媒体会话通过组合Player接口呈现一个逻辑会话。不能简单让三个播放器各自争抢音频焦点，也不能将WebView中的计时器当作后台服务。

每次手动切换带递增revision，只允许最新准备完成的资源提交；旧轨可继续播放。提交时短淡出旧轨，停止后再淡入新轨，过渡也不超过3条发声轨。失败保持原播放与deadline。有限人声结束按相似队列续播，至多连续尝试3项；循环轨不换场次，自动续播不刷新截止。

安卓以SystemClock.elapsedRealtime为会话截止依据；UI只读取剩余时长，暂停不改截止。重启/进程恢复无法证明原计时上下文时保持停止，不能自动续听。网页结合单调时间、音频时间和墙钟记录已消耗时间，剩余时间不能因回调延迟或调慢系统时钟而增长；墙钟与单调时间明显不一致时停止并提示重新播放。音频图预排最后10秒主增益渐弱和停止，恢复页面/AudioContext前先核对截止，禁止先恢复音量后检查。不能只使用setInterval递减或承诺所有Safari都能后台执行JS。

第一切片必须实际测网页后台与锁屏3轨。若目标Safari不能满足，保留失败证据，优先试单一媒体输出的客户端混音传输；如仍失败，回到用户讨论平台/音频方案，不能悄悄取消网页混音、后台或把亮屏测试当作通过。完整承诺要以目标设备结果为准。

样音由同一播放协调器管理：临时暂停主播放，保存原状态，计时继续；样音结束仅在原本播放且未到期时恢复。到期停主播放和样音。APK音频焦点抢占、来电及拔耳机不得自动外放；网页使用可用的中断事件处理并实测，不能推断所有浏览器都能检测耳机。

### 推荐与目录

目录只向推荐器提供真实、可用、用户有权听的ID及分类/声音等标签；初期规则生成小候选集合，再由DeepSeek选择ID并返回简短匹配说明，服务端再次验证。偏好版本、今晚状态、目录版本与明确反馈用于缓存；换一个排除上一项。AI失效使用明确标注的规则降级，不伪装AI成功。无偏好给通用候选，悬疑/恐怖需明确喜好才参与首推。偏好与反馈作为数据传给模型，不可让用户文本覆盖服务指令或请求任意资源。

42条内容及6套引用配方保持04范围。所有资源有SHA256、真实时长、可用状态、许可索引、来源和审核标签。公开知识10篇人工核查；私有定制知识通过来源一致性检查但不自动带“人工认证”。网页/安卓混音都引用相同内容ID与归一化音量，不为每篇音频生成八种声音版本。

### 生成与额度事务

工作流为queued → writing → checking_content → synthesizing → verifying → ready；确定失败为failed，供应商状态不明为checking。TTS接口统一接受已检查文本和选定声音，返回音频暂存路径、供应商请求标识及最终完成证据；具体模型、传输、鉴权、可查询能力由后续适配器声明，未选定时不能启动真实生成或显示成功。

生成正文按Array.from(text).length计Unicode码点，含标点空白，最多2000；来源独立字段。需要重写缩短时有明确最大2次文本修正，不能截断半句或无限修正。来源检查失败即不交付知识成品；不将未联网的模型记忆充作查到来源。首版优先从人工审核的来源库挑选并引用具体片段，不满足用户主题则明确拒绝或让其另选虚构，不冒充有可靠依据。

SQLite开启foreign_keys与WAL，写事务短且使用BEGIN IMMEDIATE。创建任务、绑定账户/幂等键、预留一笔基础日或额外grant在同一事务内完成；供应商网络调用不占数据库事务。唯一(owner_id,idempotency_key)防重复任务，ledger.job_id唯一防重复结算，grant.request_id唯一防重复批准。额外次数先按到期时间使用，基础次数归发起日（北京时间）。ready与结算同一事务提交，失败释放原预留，过期额度不转到新日。

工作进程每5秒续租、租约30秒；租约失效只用于判断需恢复，不等同供应商任务失败。重启后若已持久保存最终标记和完整音频，则验证并完成；有供应商可查询任务ID则先查询；不可查询且未有完整成品时记录明确的本地未完成，不将部分音频标ready，也不盲目发第二次付费请求。客户端仅查询原job。checking前15分钟按5/15/30/60秒退避查询，之后每5分钟、最多24小时并进入人工核对列表；最终只能由已确认结果或带理由的补偿事务释放预留。上述时间是恢复/核对策略，不是生成完成SLA。

TTS未定，所以目前没有可成立的生成等待承诺。06接入检查点要记录2000字符的首包、完整音频时间、失败与断线恢复、计费量；再配置该适配器的连接/无数据/总耗时界限。用户等候过久可离开并稍后查看，不自动再扣额度。供应商对失败/部分合成仍可能收费，产品不扣成功次数不代表厂商成本为零。

### 持久化与权限

| 表/资源 | 必须的约束与用途 |
| --- | --- |
| users、sessions、recovery_codes | 规范化唯一用户名、密码哈希、服务器角色；会话/恢复码只存摘要和有效性 |
| preferences、favorites、combos | 归属由认证上下文确定；收藏唯一用户+内容，组合稳定ID/版本，冲突保留副本 |
| contents、assets、voices、rights_reviews | 公开/私有、实际资源、类别、权限与审核记录；音色绑定供应商/模型版本，不改写旧成品来源 |
| generation_jobs、quota_buckets、quota_events | 持久状态/租约/幂等键、原始日/加额桶、预留/结算/释放审计 |
| listening_sessions、ratings | 最小场次与明确评价/跳过；缺失未知，有效收听后次日轻量呈现 |
| feedback、quota_grants、admin_actions | 匿名凭据摘要/账号归属、实际处理结果、一次性加额与操作记录 |
| deletion_tombstones | 删除后拒绝访问及备份恢复后的再清理依据 |

API统一/v1。公开：GET /catalog、GET /voices、POST /recommendations、GET /media/:id（只公开资源）。身份：POST /auth/register、/auth/login、/auth/recover、/auth/logout与GET /me。个人：PUT /preferences、POST /sync、GET /quota、POST /jobs、GET /jobs/:id、GET /jobs、POST /ratings、POST /feedback、GET /feedback/:id。管理员：GET /admin/feedback、POST /admin/feedback/:id/resolve。私有媒体每个Range请求都要检查当前会话和owner，不发永久公开链接；预览权与正式内容分开。服务端JSON Schema验证字段，错误体为{code,message,requestId,retryable}，真实返回401/403/404/409/422/429/503等状态；无权私有对象用404避免泄漏存在。

错误码明确区分AUTH_REQUIRED、FORBIDDEN、QUOTA_EXHAUSTED、VOICE_UNAVAILABLE、CONTENT_UNAVAILABLE、VERSION_CONFLICT、INVALID_INPUT、GENERATION_UNAVAILABLE及JOB_CHECKING。网络结果丢失用相同幂等键查询/重发创建请求，不根据UI超时造第二任务。幂等键同请求重复返回原结果，不同payload复用则409。

密码使用Node内置异步scrypt，随机16字节盐，初始N=2^17/r=8/p=1、maxmem256MiB，比较使用恒定时间；目标服务器压测决定认证并发，最多同时2次高成本哈希，其余限流，不下调到不安全参数。密码15—128码点，允许Unicode及粘贴，不静默截断。会话随机32字节，服务端摘要，初定30天有效，可撤销；恢复码随机32字节，仅一次展示，验证后消费并撤销全部旧会话。网页登录用Secure/HttpOnly/SameSite cookie，变更操作校验Origin及CSRF令牌。登录按IP与规范化用户名双限流，错误提示不泄漏口令。

安卓会话由原生桥接存储：Keystore保护加密密钥，加密后的会话放应用私有目录；原生ApiBridge只允许本服务路径并注入会话，私有媒体由原生播放器加鉴权头。不得把token写localStorage、普通Preferences、日志或URL。退出撤销服务器会话、停私有播放并清除该账号私有缓存。匿名收藏/组合用IndexedDB，按匿名空间隔离；登陆迁移副本确认成功后才更新同步标记，冲突返回409并保留两份。

管理角色只能由本机管理命令赋予，普通注册不能带role=admin。匿名反馈返回随机查询凭据，数据库仅存摘要，凭据不放URL；登录关联需证明持有匿名凭据。管理员处理同申请幂等，任何加额必须正整数与未来期限。

## 外部依赖与权限

| 依赖 | 当前证据 | 后续检查点 |
| --- | --- | --- |
| DeepSeek | 用户自述已有账号和余额；未读取密钥/调用 | 文本与推荐真实调用、非思考配置、计费、来源库验证 |
| TTS | 用户明确暂不选；比较记录已保存 | 06先确定可商用且实际可用的模型/8种候选，测试完整成品与恢复；未就绪可继续播放/账号模块，但不能宣称完整主线交付 |
| 音频内容 | 从零收集/制作，尚未取得42条成品 | 来源/许可/事实审核与逐条音频验收；官网样音不直接重分发 |
| Android | 小米17Pro可作为拟测设备，系统版本未知；SDK待配置 | 实际连接、调试授权、构建和30分钟测试；不把已报型号算已取得设备 |
| iPhone Safari | 之前提出安排设备的问题尚无回复 | 必须取得设备/可复核真人操作结果；没有则该端未测，不写支持通过 |
| 后端与HTTPS | 未选择或采购主机、域名、对象存储 | 在付费/上线授权前形成实际报价和访问方案；本地开发不等同公网可用 |
| 工作目录 | D:\sleep写探测失败；已有项目可写 | 暂沿用现有项目，物理E盘；不擅改ACL。用户若修复D盘再迁移，先校验文件与流程快照 |

客户端不保存供应商密钥；本机.env与部署秘密文件不入Git，不在聊天或日志输出。环境变量至少为DATABASE_PATH、AUDIO_ROOT、APP_ORIGIN、SERVER_MODE、DEEPSEEK_API_KEY、TTS_PROVIDER、所选语音凭据、MONTHLY_BUDGET_CNY；TTS_PROVIDER为空时生成返回真实不可用，不能返回演示成品。beta/formal只切额度耗尽去向，不产生支付行为。反馈仍保持App内，不自动发邮件/短信。

## 成本风险与替代

详见tts-comparison-20261028.md和计算JSON。9人每天用满2次、30天、每篇2000纯汉字是540篇/月的场景：腾讯普通大模型TTS129.60元，千问3为172.80元，Qwen-Audio3.0 Flash或CosyVoice v3 Flash为216元，MiniMax Turbo432元、HD756元，豆包2.0为324元。此处仅作敏感性分析，不选定供应商，不将9份问卷等同9名活跃付费用户。

DeepSeek文本旧场景每篇0.017—0.034元依赖1000输入/4000输出token假设，540篇为9.18—18.36元；推荐、来源检索、重试和系统提示额外成本另计，实际token须测。公开预生成内容只合成一次并复用，播放仍可能发生存储/流量费用。

服务器/域名/备份未报价，不能给出已确认总成本。128kbps单轨每天30分钟、9人、30天约7.776GB传输，三轨最高约23.328GB，未含缓存、协议和重试。2000字按128kbps生成10分钟音频约9.6MB；540篇约5.184GB/月新音频，不能把目标5—10分钟当每篇实际时长。

预算检查点：接入测试前看实际计费规则；首次一批样音后对账；开放内测前用预计活跃人数和实测平均字数/失败率估算；运行中在已设置月预算80%和100%提醒开发者。预算只是提醒基线，200元以上可提高不代表自动充值/采购。未设置可审阅预算与服务配置前不公开开放付费生成。供应商/模型切换要保持历史voice_id和文件可追溯，不悄悄改变用户选中声音。

优先风险为网页尤其Safari后台混音和定时、安卓原生组合Player的系统交互、工具链可用性；其次为资源合法性/质量、TTS与来源检查、并发额度及私有访问。第一播放检查点不通过时先修复或请用户调整方案，避免把接口与页面堆完才发现无法睡前使用。Flutter或音频传输替代需要重新实测，不能仅凭插件说明宣称可解决。

## 交付与运行方式

拟定npm workspaces：apps/client、apps/api、packages/contracts、packages/playback、tools/content；Android工程在apps/client/android。客户端构建为静态dist，通过Capacitor sync装入APK；后端API和任务工作进程读取同一个SQLite与音频目录。部署初期单实例，备份用SQLite在线备份或一致快照，不在写入中随意只复制主db而遗漏WAL。

06将提供命令npm.cmd ci、npm.cmd run dev、npm.cmd run test、npm.cmd run build、npm.cmd run android:debug；首切片定义这些脚本并记录实际结果，现在不能声称命令可运行。安卓调试输出为apps/client/android/app/build/outputs/apk/debug/app-debug.apk；发布签名及分发在09授权后执行。网页/设备真实测试需可信HTTPS或适当的本地调试地址，不能将HTTP临时调试配置带入正式包。APK发布内置已构建静态界面，不在后台任意下载执行远程代码。

用户已选择“内测期间保留，结束前通知后续安排”：成功生成的私有音频在内测期间保留，收藏不触发提前过期；结束前展示安排，未作通知及决定不自动删除。正文/来源保留以支持本人重播与追溯，普通日志不记录原始提示/密码/密钥。失败音频暂存24小时后清理，脱敏诊断日志14天轮转。个人数据删除请求通过已登录反馈验证，方案目标7天内处理；受理完成后即拒绝访问，在线文件24小时内清理，备份最长7天自然淘汰，恢复时重放删除记录。该处理目标须在发布材料中明确，当前不是已实施承诺。

开发与内测各日加密备份一次，滚动7份，密钥独立保管；上线前必须做一次恢复与权限校验，明确单机备份对整机损坏的限制。运行状态需显示API健康、工作进程心跳、排队/checking任务、磁盘空间和费用估算；日志按requestId/jobId定位，保留真实错误但隐藏凭据。

工期以检查点推进：先播放验证，再内容/推荐/账号，再真实生成，再反馈/整体验收。原2026-11-10前目标保留为争取目标，当前双端后台、42条成品、工具与语音未定均会影响日期；不作两周必成承诺。任务及37项AC映射见tasks.md。05审批只批准计划，不自动赋予06以外阶段、付费、发布或联系用户的权限。

官方依据：[Capacitor环境](https://capacitorjs.com/docs/getting-started/environment-setup)、[Capacitor8安卓基线](https://capacitorjs.com/docs/updating/8-0)、[8.5变更](https://capacitorjs.com/docs/updating/8-5)、[安卓后台媒体服务](https://developer.android.com/media/media3/session/background-playback)、[命令行构建](https://developer.android.com/build/building-cmdline)、[Web AudioContext](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext)、[浏览器单调时间局限](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now)、[Fastify支持策略](https://fastify.dev/docs/latest/Reference/LTS/)、[密码存储参数](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)。这些是方案依据，不是本项目运行证据。
