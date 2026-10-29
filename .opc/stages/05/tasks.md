# Sleep MVP Implementation Plan / 05 · 架构与计划 · tasks.md

> 执行者按本会话OPC流程逐项完成，采用本聊天内执行；没有子代理授权。以下均是计划复选框，当前没有已执行的软件任务。流程产出位置遵从用户已选择的.opc目录约定。

**Goal:** 在Android APK和网页完成推荐→3轨收听→定时结束→再次轻量反馈，以及受控故事生成、收藏和内测加额。

**Architecture:** React共享界面、网页与Android独立音频适配器、Node单服务、SQLite持久任务与额度事务。TTS选择按用户要求保留未定，接入检查点完成前不宣称完整主线交付。

**Tech Stack:** TypeScript/React/Vite/Capacitor、Kotlin/Media3、Node/Fastify/better-sqlite3、FFmpeg。候选版本和来源见architecture.md与dependency-candidates.json。

## Global Constraints

- 42条内容、6套引用配方；自然12、噪音6、ASMR8、知识10、虚构6。
- 同时最多3轨，单独音量；手动成功切换重置30分钟，自动续播不重置，暂停仍倒数，最后10秒渐弱，到期停止误差目标≤3秒。
- 每账号每天北京时间基础2次成功生成，正文最多2000个Unicode码点含标点/空白；仅完整可播放成品成功才结算。
- 普通听音与本机收藏免登录；首次生成/云同步使用用户名密码；内测无功能会员锁，不要求手机/邀请码。
- 8款候选声音及多种风格必须经真实权限/样音/长文筛选；不绑定供应商，不复制官网样音。
- 私有成品在内测期间保留，结束前通知后续安排；不得悄悄给收藏内容加到期日。
- 常用目标≥48×48，正文默认18且≥16，正文对比≥4.5:1；320CSS宽与200%文字可完成核心操作。
- 真实验证覆盖小米17Pro APK、Android Chrome、Windows Chrome/Edge及iPhone Safari；设备版本待实测，不把模拟器或桌面WebKit当作手机Safari。
- 只执行已批准阶段，付费/公网发布/联系用户需实际授权。没有实际执行时状态一律未执行。

## 文件与接口布局

| 路径（相对项目根，均拟创建） | 单一职责 |
| --- | --- |
| package.json、package-lock.json、.gitignore、.env.example | workspaces、锁版本、忽略秘密/工具/运行数据、仅示例配置 |
| packages/contracts/src/types.ts | 内容、组合、声音、任务、额度、错误与供应商契约 |
| packages/playback/src/controller.ts、clock.ts | 平台无关命令/切换序号与截止规则 |
| apps/client/src/audio/web.ts、native.ts | 两种AudioEngine适配器 |
| apps/client/android/app/src/main/java/com/sleepmvp/app/audio/PlaybackService.kt、MixPlayer.kt、SleepTimer.kt、SleepAudioPlugin.kt | Android后台媒体、3轨与焦点、单调截止、桥接 |
| apps/client/android/app/src/main/java/com/sleepmvp/app/auth/ApiBridgePlugin.kt、SessionStore.kt | 原生鉴权请求和Keystore会话 |
| apps/client/src/features/home/Home.tsx、onboarding/Preferences.tsx、player/Player.tsx、library/Library.tsx、generation/Generate.tsx、account/Account.tsx、feedback/Feedback.tsx、admin/FeedbackAdmin.tsx | 对应可见用户任务；管理入口需服务端鉴权 |
| apps/client/src/storage/local.ts、sync.ts | IndexedDB、匿名与用户隔离、版本合并 |
| apps/api/src/server.ts、config.ts、db.ts | HTTP装配、受检配置与数据库连接 |
| apps/api/src/auth/service.ts、routes.ts；catalog/service.ts、routes.ts；recommendation/service.ts、deepseek.ts | 账号、可用目录、真实推荐与规则降级 |
| apps/api/src/generation/service.ts、worker.ts、tts.ts、sources.ts；quota/service.ts | 持久生成、租约核对、语音契约、来源一致性与额度事务 |
| apps/api/src/feedback/service.ts、routes.ts；sync/service.ts；media/routes.ts | 实际反馈/加额、归属同步、鉴权Range播放 |
| apps/api/migrations/001_initial.sql；content/catalog.json、recipes.json、sources.json、rights.json | 版本化数据库、内容与许可索引 |
| tools/content/audit.mjs、tools/dev.mjs、tools/backup.mjs、tools/restore.mjs、tools/admin.mjs | 资源核对、开发启动、备份恢复、角色与人工核对操作 |
| tests/unit、tests/integration、tests/browser、tests/device；docs/runbook.md | 规则测试、真实数据库/HTTP集成、页面与设备证据、运行恢复说明 |

公共接口在T1定义，后续任务不得另造不同名字的同义接口；数据由schema验证后才能进入业务。初始契约草案：

```ts
export type ContentKind = 'nature'|'noise'|'asmr'|'knowledge'|'fiction';
export type PlaybackStatus = 'idle'|'loading'|'playing'|'paused'|'ended'|'error';
export type Trigger = 'manual'|'auto';
export type Layer = {contentId:string; gain:number; loop:boolean};
export type PlaybackSnapshot = {
  status:PlaybackStatus; revision:number; layers:Layer[]; remainingMs:number;
};
export interface AudioEngine {
  switchTo(layers:Layer[],trigger:Trigger):Promise<PlaybackSnapshot>;
  pause():Promise<void>; resume():Promise<void>;
  setGain(contentId:string,gain:number):Promise<void>;
  setTimer(minutes:15|30|60):Promise<void>;
  preview(assetId:string):Promise<void>; snapshot():Promise<PlaybackSnapshot>;
}
export type JobState = 'queued'|'writing'|'checking_content'|'synthesizing'|
  'verifying'|'checking'|'ready'|'failed';
export type Voice = {id:string; provider:string; model:string; style:string;
  previewAssetId:string; available:boolean};
export type GenerationInput = {
  kind:'knowledge'|'fiction'; theme:string; voiceId:string; idempotencyKey:string;
};
export type TtsInput = {jobId:string; text:string; voice:Voice; tempDir:string};
export type TtsArtifact = {path:string; providerRequestId:string;
  completionEvidence:string; billedUnits:number|null};
export interface TtsProvider {
  synthesize(input:TtsInput):Promise<TtsArtifact>;
  reconcile(providerRequestId:string):Promise<
    {state:'pending'|'ready'|'failed'|'unqueryable'; artifact?:TtsArtifact}>;
}
export type Quota = {day:string; baseAvailable:number; extraAvailable:number;
  reserved:number; grants:{id:string;available:number;expiresAt:string}[]};
export type ApiError = {code:string;message:string;requestId:string;retryable:boolean};
```

层数、gain在0—1且有限、可播放权限等在客户端与服务端/原生桥都校验。completionEvidence非空只证明适配器记录了供应商最终信号，必须再检查文件可解码、非空和文本检查状态，不能仅凭字符串结算。可查询与不可查询接口统一返回明确状态，不捏造供应商查询能力。

## 主线任务与顺序

### T1：3轨在两端实际播放并按截止停止（最高风险先验证）

依赖：05批准；设备可访问与安卓工具。文件：根配置、packages/contracts、packages/playback、client音频适配器与Android audio目录、tests/unit/playback.test.ts、tests/device/playback-matrix.md。交付是实际网页和可安装调试APK，使用自制明确标注的技术音频，不将其冒充42条正式素材。

- [ ] 定义上列AudioEngine与共享测试时钟；先写规则测试，验证无实现时失败。
- [ ] 建立最小workspaces与Android工程，把脚本定义为dev/test/build/android:debug；依赖安装后锁版本。SDK/JDK/Gradle缓存定位到E盘项目.tools，不改系统JAVA_HOME或既有项目。
- [ ] 实现网页图与原生后台服务，各自控制3轨、timer、preview；共享测试用例JSON驱动TypeScript与Kotlin实现，避免两套规则漂移。
- [ ] 执行下列规则测试及实际30分钟锁屏、音频焦点、拔耳机、时间回拨/进程恢复；设备结果记录版本和误差，不用加速计时替代完整30分钟。
- [ ] 检查网页Safari；缺设备记录未测；实际失败先定位并比较单一媒体输出传输，不继续承诺全部平台已通过。保存第一检查点结果并复核后再进入T2的大量制作。

核心规则实现与测试的接口示例（计划内容，当前无源文件）：

```ts
// packages/playback/src/clock.ts
export function remainingMs(deadlineMs:number,nowMs:number):number {
  return Math.max(0,deadlineMs-nowMs);
}
export function deadlineAfterChange(oldDeadline:number,now:number,
  trigger:'manual'|'auto',committed:boolean):number {
  return committed && trigger==='manual' ? now+30*60_000 : oldDeadline;
}
// tests/unit/playback.test.ts
import {expect,it} from 'vitest';
import {remainingMs,deadlineAfterChange} from '../../packages/playback/src/clock';
it('auto and failed switches preserve the original deadline',()=>{
  expect(deadlineAfterChange(1_800_000,300_000,'auto',true)).toBe(1_800_000);
  expect(deadlineAfterChange(1_800_000,300_000,'manual',false)).toBe(1_800_000);
  expect(deadlineAfterChange(1_800_000,300_000,'manual',true)).toBe(2_100_000);
  expect(remainingMs(1_800_000,1_900_000)).toBe(0);
});
```

运行：npm.cmd run test -- tests/unit/playback.test.ts；Android工程内gradlew.bat testDebugUnitTest、assembleDebug。测试脚本由本任务建立；当前均未执行。检查点必须区分小函数测试和真实媒体播放，前者不证明后台可靠。

### T2：真实目录、合法素材和组合能被两端播放

依赖T1。文件：content四份索引、tools/content/audit.mjs、apps/api/src/catalog、media、tests/integration/catalog.test.ts、docs/content-review.md。

- [ ] 为每个目录项定义Content记录与可用状态，导入一套真实资源→API列出→两端播放；不先用占位文件计数。
- [ ] 补齐42条/21类、6配方、SHA256、分类/时长、许可证据、知识来源/审核人/时间；10篇知识经人工复核后公开，生成语音部分等待T6的供应商检查点。
- [ ] audit.mjs逐项调用ffprobe、检查非空/解码、配方≤3且引用存在；执行ffmpeg峰值检查和人工试听，无明显接缝；同素材不同编码不计两条。
- [ ] T1的测试素材与正式目录隔离。公开/私有Range请求分别测试200/206/416，以及下架后不再推荐；记录所有未就绪内容，不能把不完整目录标完成。

接口：CatalogService.listAvailable(viewerId?:string):Promise<Content[]>；MediaService.authorize(assetId:string,viewerId?:string):Promise<AuthorizedAsset>。Content与AuthorizedAsset的字段按architecture.md目录/资源表定义到contracts，至少含id、kind、tags、assetId、durationMs、scope、ownerId、reviewStatus、available、sha256和sourceRefs；不得将文件系统路径直接公开给客户端。

### T3：首次偏好→首推→换一个→次日反馈形成闭环

依赖T1及T2至少一组正式候选；全目录验收仍由T2负责。文件：client home/onboarding/player、storage/local.ts、api recommendation、tests/integration/recommendation.test.ts、tests/browser/listening.md。

- [ ] 完成一屏偏好及跳过、四种今晚状态和一个首推；填偏好是可选项。匿名本机保留，AI请求仅传必要偏好与候选。
- [ ] RecommendationService.choose(input:{preferencesVersion:string;intent?:string;excludeId?:string;candidateIds:string[]}):Promise<{id:string;mode:'ai'|'rules'}>接DeepSeek；只接受当前可用ID，失败实际降级。
- [ ] 用“不存在ID、私有ID、空目录、悬疑未明确喜好、换走上一项、快速连续点击”集成场景检查选择与加载竞态；每次只提交最新revision。
- [ ] 保存真实收听场次及评价/跳过；下次北京时间日期变化后轻量显示上次有效收听评价，不挡播放、不重复追问；缺失不记满意。
- [ ] 从冷启动实际走到愿继续听的播放，记录动作与耗时；工程自测不冒充5人7晚验证。

### T4：账号、恢复、云同步与私有访问

依赖T3本机数据契约。文件：api auth、db.ts、migrations、sync/service.ts；client account与storage/sync.ts；Android auth目录；tests/integration/auth-sync.test.ts。

- [ ] 创建用户/会话/恢复码/偏好/收藏/组合基础表；scrypt参数、随机会话、一次性恢复码按架构实现；错误与日志屏蔽凭据。
- [ ] 首次生成/同步才出现登录，成功回原表单；匿名仍能听音。原生桥保存Keystore保护的会话，网页安全cookie与CSRF校验。
- [ ] SyncService.merge(viewerId:string,changes:SyncChanges):Promise<SyncResult>按稳定ID去重收藏，同名组合保留两份；revision冲突返回409并保留本机副本。
- [ ] 实测账号A/B访问彼此任务/媒体/反馈被拒绝，登录失败保持草稿；恢复码第二次被拒绝，旧会话失效；退出立即停止私有音频并清缓存。
- [ ] 做备份还原小样，验证账号归属、删除记录与会话撤销状态。不得仅以页面隐藏证明权限正确。

### T5：持久生成与额度账本先证明并发一致性

依赖T4。文件：generation/service.ts、worker.ts、quota/service.ts、migrations、tests/integration/quota-jobs.test.ts。

- [ ] 定义GenerationService.create(viewerId:string,input:GenerationInput):Promise<Job>、get(viewerId:string,id:string):Promise<Job>；QuotaService.reserve、settle、release均接受jobId且在同一SQLite事务中落账。
- [ ] 建唯一(owner_id,idempotency_key)、quota_events(job_id,event_type)、quota_grants(request_id)，使用BEGIN IMMEDIATE读取可用桶并更新预留。settle与ready必须共同提交；重放相同事件只返回已有结果。
- [ ] 用临时真实SQLite数据库执行两并发任务抢最后一次、同幂等键重发、不同payload复用键、跨北京时间零点、额外额度过期、重复settle/release；检查余额不负且事件仅一笔。
- [ ] 写入租约/阶段/供应商标识与最终文件证据，模拟工作进程重启；仅凭HTTP超时不能failed/返额，不可查询状态不可自动发第二付费请求。
- [ ] 本任务允许明确标注的本地故障注入供应商来测事务；UI不能对真人把模拟任务说成真实生成。这些测试不完成T6。

事务骨架应保持以下边界（在quota/service.ts实现具体参数化SQL）：

```sql
BEGIN IMMEDIATE;
-- 查询同一owner及幂等键，存在则校验payload摘要并返回原任务。
-- 选择未过期额外桶或发起日基础桶，执行受available >= 1约束的UPDATE。
-- 检查受影响行数为1后插入任务、预留事件；否则ROLLBACK返回QUOTA_EXHAUSTED。
COMMIT;
-- 供应商网络调用只能在事务提交之后。
```

### T6：选定并接通真实TTS，交付可播放故事

依赖T2、T5、用户后续模型选择及可用凭据/调用授权。这是当前明确保留的依赖，不以随机默认供应商绕过。文件：generation/tts.ts、所选providers目录、sources.ts、client generation、voices索引、tests/integration/generation-live.md、docs/voice-review.md。

- [ ] 按已准备的同文本试听办法选择实际模型，筛8款候选与5类风格、商用条件和自有合法样音。记录最终voice_id/provider/model；样音权限单独核对。
- [ ] 实现TtsProvider契约、完整结束标记、暂存→解码检查→成品落盘；确定性失败释放预留，checking先核对；退出生成页面不停止后台任务。
- [ ] DeepSeek输出正文与来源分栏；正文超2000码点最多修正2次，仍超则失败；知识来源校验不过不发知识成品，虚构明确标记。
- [ ] 用实际服务生成一篇知识、一篇虚构，核对来源、成品时长/声音、实际账单；记录2000字符样本首包与完整时间，再设该适配器超时界限。模拟断线、网络丢响应、音频保存失败，检查不重复收费请求/不扣成功额度。
- [ ] 生成期间保持原收听；ready后需用户点播放才切换，重播不再调用TTS。额度用尽显示真实数与反馈加额入口；TTS未配置显示真实不可用，不返回假音频。
- [ ] 将选定供应商的真实声音用于T2预生成知识/虚构，完成42条目录及8种候选的实际验收。

### T7：反馈→人工处理→用户查看加额结果

依赖T4、T5。文件：api feedback、admin、quota；client feedback与admin；tools/admin.mjs；tests/integration/feedback-grants.test.ts。

- [ ] FeedbackService.submit(viewerId:string|null,input:FeedbackInput):Promise<FeedbackReceipt>保存1—500码点说明与幂等键，匿名receipt持有私密随机凭据；加额必须登录。
- [ ] FeedbackService.resolve(adminId:string,requestId:string,input:{reply:string;grantCount?:number;expiresAt?:string;idempotencyKey:string}):Promise<FeedbackResult>在同事务内写处理与唯一grant；次数非正整数或过期期限拒绝。
- [ ] 管理员由本机工具赋角色；普通账号直接请求管理接口仍403。重复批准返回相同grant，不能二次入账。
- [ ] 用户在App查看已提交/处理中/已处理和实际回复；保存失败留草稿；匿名归属迁移验证receipt；beta申请/formal VIP信息去向分别测试，无支付成功页。

### T8：将大、柔和、干净的界面落实到全部主线

依赖T3—T7的真实行为。文件：client各feature、src/styles/tokens.css、src/components、tests/browser/accessibility.md。

- [ ] 先核对现有界面，再按适用设计技能形成统一字号、间距、颜色与控件，不引入新的功能范围。
- [ ] 将推荐/播放器/组合滑块/生成记录/登录/反馈接真实接口；收藏删除需确认，表单失败保留输入；样音始终受同一播放协调器管理。
- [ ] 320CSS宽、200%文字、键盘焦点、屏幕阅读标签/滑块值、48px触控与4.5对比逐项记录；大而柔不能靠极浅字实现。
- [ ] 检查首次使用可跳过、日常首推可直接播放、自定义与反馈为次级入口，不能让登录或任务完成打断现有音频。

### T9：一致备份、删除与故障恢复能实际运行

依赖T4—T7。文件：tools/backup.mjs、restore.mjs、admin.mjs；api media与worker；docs/runbook.md；tests/integration/recovery.test.ts。

- [ ] SQLite在线备份与文件清单一致，日备份滚动7份且加密；恢复先重放删除记录，再开放API，不将已删除私有音频重新曝光。
- [ ] 用户已登录反馈确认删除归属；在线拒绝访问后清理文件，按架构期限记录实际完成；内测结束前通知音频后续安排，未通知不自动过期。
- [ ] 断进程/重启/磁盘满/供应商不明/媒资丢失故障注入，验证无ready空文件、重复结算或无限重试；记录未能核对任务供开发者处理。
- [ ] 健康页检查数据库、工作进程心跳、存储余量和checking数量；检查日志无密码、token、恢复码、供应商密钥和原始用户提示。

### T10：交付完整主线与可重现构建，进入07

依赖T1—T9及所需实际设备/服务。文件：docs/runbook.md、tests/device/playback-matrix.md、.opc/stages/06/build.md与真实证据清单（06才创建）。

- [ ] 在干净锁文件安装后执行测试、静态构建和APK构建；记录版本、命令、输出路径及文件哈希，无密钥入包。
- [ ] Android APK和网页分别完整走偏好→首推→换一项/混搭→定时结束→评价；另走登录→生成→成品→收藏重播→反馈→管理员加额→用户看到余额。
- [ ] 对37项AC逐项写通过/失败/未测及证据定位，不以单元测试覆盖代替设备/供应商/音频试听。所有未解决项进入07清单。
- [ ] 提交06可运行版本供用户审核；07全面技术检查、08真实用户验证、09发布各守自身阶段，不自动联系用户或上线。

## 依赖与验收映射

依赖顺序：T1→T2/T3→T4→T5→T6；T7依赖T4/T5，T8整合T3—T7，T9依赖T4—T7，T10依赖全部。可以独立制作目录资料、记录许可，但不提前把模块分成多个代理或把未批准任务实际开工。

| 需求 | 验收编号（与04完全一致） | 主责任任务 |
| --- | --- | --- |
| REQ-01 | AC-01a、AC-01b | T3、T8 |
| REQ-02 | AC-02a、AC-02b | T2、T3 |
| REQ-03 | AC-03a、AC-03b、AC-03c | T1、T3 |
| REQ-04 | AC-04a、AC-04b | T1、T2 |
| REQ-05 | AC-05a、AC-05b、AC-05c、AC-05d | T1 |
| REQ-06 | AC-06a、AC-06b | T2、T6 |
| REQ-07 | AC-07a、AC-07b、AC-07c、AC-07d、AC-07e | T5、T6 |
| REQ-08 | AC-08a、AC-08b | T3、T4、T8 |
| REQ-09 | AC-09a、AC-09b、AC-09c | T4、T9 |
| REQ-10 | AC-10a、AC-10b | T3、T8 |
| REQ-11 | AC-11a、AC-11b、AC-11c | T7 |
| REQ-12 | AC-12a | T6、T7 |
| REQ-13 | AC-13a、AC-13b | T8 |
| REQ-14 | AC-14a、AC-14b | T1、T9、T10 |
| REQ-15 | AC-15a、AC-15b | T1、T6、T8 |

T10对所有AC进行主线交付核对；07另做独立技术质量判断。每个任务结束保存自己的变更/验证记录，真实Git提交在初始化仓库后进行，不在本阶段伪造commit。

## 验证方法

规则测试覆盖截止、切换revision、最多3轨、状态机；SQLite/HTTP集成覆盖真实事务/幂等/跨日/归属/恢复/额外额度；浏览器人工或自动化测试覆盖可见动作、布局、网络状态；真机覆盖锁屏30分钟、中断和耳机。API测试使用Fastify.inject与临时实际数据库；外部服务测试单列真实调用与费用，明确区分故障注入与真实依赖。

正式音频逐条用ffprobe和ffmpeg核对时长/峰值/解码，3轨混合也查峰值并人工试听。为满足单层调音量不影响其他层，可先使用固定三轨预留余量（每轨最大线性增益0.89125/3）及文件峰值检查；如果听感或响度不足，再评估真实混音输出处理，不能用动态归一化悄悄改变其他滑块的有效增益。最终≤−1dBFS目标由实际混音检查验证，不由公式替代。

设备证据至少记录device/model、OS、WebView/浏览器版本、构建哈希、网络、开始/结束、实际停止偏差、音轨/配方、暂停/续播/焦点/耳机动作及异常。每个承诺支持的端完成真实30分钟；无设备或失败均明确列出。当前全部软件/设备验收未执行。

## 预算与检查点

1. T1检查后台与工具链，失败先修复或调整方案，不大量投入内容/UI。
2. T2核42条真实资源与许可，任何不足明确标记；TTS相关内容待T6接通，不能占位通过。
3. T6按用户后续选择开通语音。真实付费测试前提供可审阅样本/费用范围及所需授权；不因05批准自动注册、充值或扣费。
4. T6完成后，以实测字数、计费单位、耗时、失败率与人数更新成本，不把2000汉字单价当所有故事固定价格。
5. T9/T10检查磁盘、备份恢复、预计服务与流量，形成实际主机/HTTPS报价；未授权不采购或公开发布。

工期不从问卷份数推算。2026-11-10是争取形成可测试版本的目标；SDK、Safari设备、声音供应商、42条音频及10篇知识人工复核等未就绪会影响日期。T1、T6结束后用真实耗时更新后续排期；两周不能作为跳过07/08或隐瞒缺口的理由。

## 完成定义

05完成定义是可评审技术方案、真实依赖状态、任务先后与验收映射，以及成本/风险/运行方式明确；不是所有工程测试已通过。本阶段声音选型按用户明确要求延期，设备系统版本、iPhone安排、主机/HTTPS报价仍列实际依赖。

06完成定义是T1—T10形成真实可运行闭环、完整内容及可重现版本；语音供应商未接通、只生成文本、静态页面、模拟后端或缺设备通过证据均不能称双端完整交付。技术原型可先运行并清楚标识，保留用户按证据调整方向的权利。
