# 06 · 完整主线构建 · build.md

## 运行方式与版本

2026-10-28（Australia/Sydney），06早期可操作前端预览，尚非完整交付。05批准后已初始化本地Git并创建React/TypeScript/Vite与Capacitor Android工程，未创建发布或假commit。

项目根执行npm.cmd ci、npm.cmd run dev（5173）、npm.cmd run build、npm.cmd run test。当前为用户独立运行的预览在http://localhost:5176/?preview=1，进程信息见.tools/preview.pid。依赖锁定在package-lock.json；本机Node24.16.0，实际网页构建成功。

## 端到端主线

当前前端已切换为用户指定的v1.2声音空间，详见design-v12-build.md。默认恢复三轨/尝试播放，首次普通触碰解锁；气泡拖动/缩放调音量，另一个滑杆调整未来偏好。声音库、阅读、收藏、定时、账号及真实反馈移入按需打开的二级面板。旧首页单圆画面及下列历史描述不再代表当前布局。35项单元/服务、34项新设计核心、12项边界、83项内容、14项账号/反馈流程检查通过；长时/真机未因此判定通过。

目前可完成：可跳过偏好→首页一段声音→点击实际播放→换一个/今晚状态→声音列表→最多3轨独立音量→15/30/60分钟定时→收藏/一键保存组合、可选改名→刷新后重播。首页预览可跳过偏好弹窗但不假写用户已完成。用户随后要求极致极简与气泡元素，已改为图标为主、按需展开的minimal-bubbles-v1，未实现的页面不在当前导航展示。

后台媒体与桥接源码已写入Android工程，尚未完成编译或手机运行验证。用户“前端先这样,下一步”后，已接通网页的真实账号、收藏同步、反馈、人工加额与持久额度服务，具体见backend-build.md；AI推荐、完整目录与人声生成尚未接通，不能称完整MVP。

## 真实依赖与模拟边界

原8段音频由tools/generate-audio.mjs实际生成，是自制合成技术素材，保留旧ID以兼容已有收藏。后续按用户“所有的新内容都直接通过审核,加入app测试”接入26条新基础声音、1条补充英语访谈、6套新配方及16篇可读稿件。当前共35条可播放音频（含原8条），声音库展示6套新配方；16篇稿件尚无合成人声。用户直接批准测试与实际人工听验/事实复核分开记录，见content-test-approval.md。收藏/组合真实存IndexedDB并可同步；未选择TTS、未调用付费AI。

JDK21和Android命令行工具已从官方地址下载并核对SHA256。Windows长路径导致第一次SDK解压失败，改用E:\sleep-mvp-tools-01a17c09作为短SDK/Gradle路径，项目仍在原E盘映射目录；不更改系统Java配置。

2026-10-28 22:26更新：DeepSeek推荐服务端与降级已接入（recommendation-build.md），但本机配置的密钥被DeepSeek拒绝（401），真实AI推荐未生效；所有推荐目前为标注清楚的规则降级。APK中页面源为`https://localhost`，相对`/v1`请求不到达电脑API，手机端推荐/账号/反馈目前走本地降级，播放/混音/定时由原生Media3服务承担。用户决定只测安卓真机、不面向iOS、TTS稍等（policy.md）。

## 实际运行证据

tests/unit/playback.test.ts实际7项通过；最初Windows Chrome网页操作检查16项通过，见evidence/browser-playback-checks.json；前端预览调整后重新实测11项通过，见evidence/frontend-preview-checks.json，包括320/390宽时首屏播放按钮不会被底部播放器遮住。真实检查包括AudioContext运行、3轨、第4轨拦截、独立音量、保存与刷新恢复、暂停计时、加速截止测试以及320/390宽布局。加速截止不是完整30分钟验证。

极简气泡版实际26项检查通过，见evidence/minimal-ui-checks.json，当前截图为minimal-desktop.png与minimal-mobile.png。evidence/frontend-desktop.png和frontend-mobile.png等旧截图保留为设计历史，不代表当前版本。真实30分钟桌面测试采样后按用户前端优先要求中断，见evidence/desktop-30min-soak.json；不判通过，不冒充真机锁屏。用户手机未连接，iPhone也未取得测试证据。

后续已按用户要求增加按钮原位毛玻璃展开/收回及8种播放联动氛围场景，新增28项浏览器检查通过（evidence/glass-ambient-checks.json）。背景放大1.2倍铺满，20px模糊、透明度与暗色遮罩使其不抢前景；混音以第一轨作为背景。当前视觉细节和截图索引见frontend-design.md的后续修订，不能用旧截图代替新效果。

2026-10-28 22:26：全部54项单元/服务检查通过（含新增19项推荐边界，模拟供应商），evidence/recommendation-unit-tests.json；预览页实际点击“按我的偏好组合”返回200并真实显示降级提示，无控制台错误。DeepSeek两次真实短请求与余额接口均401，未计费，evidence/deepseek-live-check-20261028.json。首个调试APK实际编译成功（Gradle 8.14.3，3分55秒，`npm.cmd run android:sync`后`node tools/android-build.mjs`；修复cmd在NoDefaultCurrentDirectoryInExePath=1时找不到gradlew.bat）：apps/client/android/app/build/outputs/apk/debug/app-debug.apk，144257024字节，SHA256 53c9f75bfc3e36760c8c2bf20c8a7a50b649ef0a95b088e2dc6a7623f16fb1a2，com.sleepmvp.app 1.0，targetSdk 36，含前台媒体服务权限；原生SleepTimerTest 3项通过。编译成功不等于真机可用：尚未安装到手机。

## 缺陷与剩余工作

用户已表示前端先保留当前版，设计记录见frontend-design.md；新内容沿用声音列表/分类和毛玻璃阅读/来源面板。账号与反馈入口可发现性仍在frontend-backlog.md。内容导入后的32项单元/服务检查、原26项播放与收藏回归、28项动效背景检查通过，内容逐项实测结果见evidence/content-import-browser-checks.json与后续记录。前端尚需核对200%文字与完整键盘流程；原生APK、系统焦点/中断/锁屏真机验证、网页完整30分钟与Safari后台仍未验收。16篇稿件对应人声音频、8款声音、DeepSeek/TTS实际接入及原生账号桥接等仍待完成。

2026-10-28更新：iPhone/Safari验证按用户决定移出范围；TTS与16篇人声按用户“稍等”暂缓；仍待安卓真机安装、锁屏30分钟、音频焦点/拔耳机/来电中断、有效DeepSeek密钥后的真实推荐、APK联网方式（局域网或部署，部署未授权）、首页首推/换一个/今晚状态与次日评价（T3余项）。

06保持running，不能提交/要求批准为完整交付。后续仍按用户讨论与05依赖顺序推进；本次不执行07—10、公开发布或联系用户。
