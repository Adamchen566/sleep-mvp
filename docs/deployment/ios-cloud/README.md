# 眠屿云端 Mac 构建与 TestFlight 发布指南

适用项目：`D:\sleep\sleep-mvp`  
适用读者：在 Windows 上开发眠屿、希望通过云端 Mac 构建 iOS 并邀请用户内测的项目维护者。  
核对日期：2026 年 10 月 30 日，澳大利亚悉尼时间。  
文档版本：1.0

## 1 先确认目标和当前状态

无需先购买 Mac。可以在 Windows 上维护源码，用 Codemagic 的云端 Mac 编译和签名，再上传 App Store Connect，通过 TestFlight 安装到本地 iPhone。首次需要配置 Apple 开发者账号、签名和 iOS 工程，此后重复执行构建即可。

Codemagic 是自动构建服务，不是长期开着桌面的远程 Mac，也不会自动把 APK 转成 iOS App。需要打开 Xcode 交互排查时，可以另外短租带桌面访问的 Mac。本文以 Codemagic 为主线，远程租机为补充。

**2026-11-16：用户要求首次内测包含 iOS。** 顺序是先跑通安卓内测，再发 iOS 第一版。

**重要前提：眠屿还没有可发布的 iOS 包。** Windows 上能完成的准备已于 2026 年 10 月 30 日做完（尚未提交），但 Swift 代码没有在 Mac 上编译过，也没有经过 iPhone 验收。

| 部分 | 当前情况 | 下一步 |
|---|---|---|
| 网页前端 | `apps/client`，已支持 `--mode ios` | 复用 |
| Capacitor | core、android、ios、cli 均为 8.5.3 | 随代码提交 |
| iOS 工程 | 已于 2026 年 10 月 31 日云端生成并取回到 `apps/client/ios`；根目录 `codemagic.yaml` 已换成不签名的 `ios-compile` | 用 `ios-compile` 验证 Swift 修改 |
| 原生声音插件 | Swift 版只会播放包内声音。1.6 起环境声随包、人声从服务器下载，所以 iOS 上环境声可播，**人声还不能播**（推荐到人声时会退回环境声） | 把安卓的下载、校验、边下边播移植到 Swift，再云端编译和真机验收 |
| 声音打包 | `--mode ios` 和安卓一样：只打包 57 条循环声音，需要 `VITE_AUDIO_BASE` | 在变量组里加 `VITE_AUDIO_BASE` |
| 工程接线 | `tools/ios-apply-native.mjs` 自动加入 Swift 文件、后台音频、共享 scheme、版本设置和图标 | 生成工程时自动执行 |
| API 连接 | 后端接受精确来源 `capacitor://localhost` | 服务器 `APP_ORIGIN` 加上该来源，并提供稳定 HTTPS |
| 前端版本显示 | 优先读 CI 传入的 `VITE_APP_VERSION`，Android Gradle 为后备 | 无 |
| 图标与启动图 | 由现有素材生成；图标从 512 放大到 1024 | 上架前换真正的 1024 原图 |

最低系统定为 iOS 16.4：Vite 默认构建目标就是它，API 请求用的 `AbortSignal.timeout` 也要求 iOS 16 以上。

本文不涉及创建收费账号或提交 Apple 审核，这些操作由账号持有人完成。

## 2 整体流程与完成标准

```text
Windows 修改源码并检查
    ↓ 推送选定分支
GitHub 私有仓库
    ↓ 由 Codemagic 拉取
云端 Mac 安装依赖与构建网页
    ↓ 同步资源并编译 iOS 原生代码
签名并导出 IPA
    ↓ 上传 Apple
App Store Connect 处理构建
    ↓ 分配内部测试或提交外部 Beta 审核
iPhone 使用 TestFlight 安装
    ↓ 验证锁屏播放 定时关闭 登录 同步
```

将进度分成四个里程碑：

1. **工程可生成**：云端产生可保存的 iOS 工程，之后不再每次重新创建。
2. **签名构建可上传**：产生 IPA，Apple 后台能看到对应构建号。
3. **核心功能可验收**：iPhone 上能播放、混音、锁屏持续播放并按时停止。
4. **可以邀请外部用户**：必要信息已补全，适用的 Beta 审核已通过。

编译成功只证明第二项中的部分工作完成。它不能证明播放器已正确实现、后台在线，或 App 已通过审核。

## 3 准备账号和记录表

### 3.1 必需资源

- Windows 电脑：继续使用当前电脑维护源码。
- GitHub 私有仓库：保存可构建源码、锁文件和音频资源；不要上传密钥和真实数据库。
- Codemagic 账号：单人开发先核对个人计划资格。
- Apple Developer Program 有效会员：用于签名和 TestFlight 分发。
- iPhone：安装 TestFlight，测试后台音频和中断行为。
- 可从外网访问的 HTTPS API：账号和推荐功能依赖它；Codemagic 不替代业务服务器。

仅运行模拟器或创建未签名工程不等于具备 TestFlight 分发资格。Apple 会员标准为 US$99/年，或当地货币价格，实际以账号地区结账为准。[S1]

### 3.2 填写时使用真实值

| 字段 | 示例或当前值 | 保存位置 |
|---|---|---|
| GitHub 仓库 | 项目现有私有仓库 | Codemagic 应用设置 |
| 构建分支 | 例如 `ios-cloud` | Git 与 Codemagic |
| Bundle ID | 当前配置 `com.sleepmvp.app`，正式使用前核实 | Capacitor、Xcode、Apple 三处一致 |
| App 名称 | 眠屿 | Apple App 记录与项目 |
| App Apple ID | Apple 自动分配的数字 | App Store Connect |
| Apple Team ID | 开发者团队标识 | Apple 账号与签名设置 |
| API 集成名称 | `sleep-appstore` | Codemagic，需与 YAML 一致 |
| API 地址 | `https://api.example.com` 是占位值 | Codemagic 变量组 |
| 版本号 | 例如 `0.1.0` | YAML 的 APP_VERSION |

Bundle ID、App Apple ID、Team ID、API Key ID 是不同概念，不能互相替换。API Key ID 和 Issuer ID 要在集成中填写；`.p8` 私钥和 `.p12` 签名私钥不应出现在本表、Git 或客户端。

## 4 检查并准备 Windows 项目

先检查已有修改，不要覆盖或丢弃未提交内容。

```powershell
Set-Location -LiteralPath 'D:\sleep\sleep-mvp'
git status --short
git remote -v
```

如需隔离 iOS 工作，可在确认当前分支和已有修改后创建工作分支。不要无条件切换分支或提交整个工作目录。

`@capacitor/ios@8.5.3` 已写入 `apps/client/package.json` 和 `package-lock.json`，两者要一起提交。以后升级时重新核对 core、cli、android 和 ios 的兼容版本。在 Windows 上重新安装依赖时要加 `--ignore-scripts`，否则 npm 会尝试编译 better-sqlite3 而失败：

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run build
```

推送前检查这些项目：

- 不提交 `.env`、`.env.production`、数据库、恢复码、服务端 AI Key、Apple 私钥。
- 音频、图标等构建所需资源必须能在全新云端 checkout 中取得，不能只存在于本机。
- **待定（2026-12-25）**：音频已经不在仓库里了（见[版本控制说明](../../development/版本控制说明.md)第 5 节），下面模板里「Fetch packaged sounds from Git LFS」这一步拉不到安装包要带的 57 条循环声音（约 140 MB，清单由 `node tools/audio-index.mjs --lfs-include` 给出）。做云端构建之前，要先给这些声音定一个新来源（比如从服务器下载），再改这一步。构建时会逐个核对 SHA-256，拿不到声音会直接失败，不会打出没声音的包。
- 保留 `apps/client/android/app/build.gradle` 等当前构建仍读取的文件。删除 Android 目录会让现有 Vite 配置报错。
- 后台依赖若包含原生模块，`npm ci` 也可能需要在 macOS 上编译；Windows 已安装成功不能证明云端成功。

## 5 先完成眠屿的 iOS 适配

### 5.1 iOS 音频插件

前端在 `apps/client/src/audio/native.ts` 注册名为 `SleepAudio` 的 Capacitor 插件。Swift 实现已放在 `apps/client/ios-native/SleepAudio`，播放规则对照 Android 的 `MixController`，修改任一端都要同步另一端。播放器用 AVAudioPlayer，MP3 循环接缝需要在真机上试听确认。

| 接口 | iOS 实现的行为 |
|---|---|
| configure | 读取声音目录，将网页资源路径映射到包内音频 |
| switchTo | 切换组合，支持最多三轨及对应增益和循环设置 |
| pause / resume / stop | 控制所有轨道，并同步播放状态 |
| setGain | 修改指定轨道音量 |
| setTimer | 设置剩余时长、渐弱或停止逻辑，与产品规则一致 |
| preview | 试听与正式播放之间正确切换 |
| snapshot | 返回前端约定的 PlaybackSnapshot |
| state 事件 | 让界面持续反映真实原生播放状态 |

可使用 AVFoundation 实现播放器。需要处理资源路径、循环边界、混音、播放中断、耳机或蓝牙路由变化和停止后的资源释放。后台计时应以真实时间或截止时间计算，不应依靠页面 JavaScript 的计时器准确运行。

在 App 的 Info.plist 中启用后台音频，并正确配置和激活 AVAudioSession 的 playback 会话。后台模式只是必要配置，不会自动实现播放器或保证连续播放。[S8]

```xml
<key>UIBackgroundModes</key>
<array>
    <string>audio</string>
</array>
```

`tools/ios-apply-native.mjs` 负责把 Swift 文件加入 App target、写入上面的后台模式，并把 `Main.storyboard` 指向注册插件的 `MainViewController`。Swift 文件只被引用、不被复制，所以 `ios-native` 始终是唯一的源码位置。首次生成工作流会接着做一次不签名的模拟器编译，这是 Swift 代码第一次真正参与编译。原生插件指南见 [S7]。

如果为了先验证工程而临时使用 WebAudioEngine，必须标为开发占位版本；不要将其当作已完成锁屏和后台音频验收的内测版本。

### 5.2 API 和来源适配

前端通过 `VITE_API_BASE` 决定是否使用绝对 URL 和 Bearer token。iOS 构建需要明确的 HTTPS API 根地址，不使用 Windows 的 `127.0.0.1` 或 `localhost`。

Capacitor iOS 的默认来源是 `capacitor://localhost`。后端生产校验已放行这一个精确值，其他非 HTTPS 来源仍会启动失败。服务器需要配置：

```text
APP_ORIGIN=https://localhost,capacitor://localhost
```

后端测试已覆盖预检 OPTIONS、Content-Type、Authorization、X-Session-Transport、X-CSRF-Token 和 Bearer 登录，但还要在 iPhone 上实测。网页端继续执行自身的来源与 CSRF 检查。

Codemagic 环境变量中的 VITE_ 前缀值会被打包进网页资源。API 地址可以公开，服务端 AI Key 和数据库凭据不能放进去。不要为解决网络问题全局关闭 iOS 网络安全限制；先提供有效 HTTPS 证书和正常的服务器链路。

### 5.3 版本号和构建模式

`vite.config.ts` 已对 `android` 和 `ios` 两种模式校验 API 地址（环境变量或 `apps/client/.env.ios` 都可以），并优先使用 CI 传入的 `VITE_APP_VERSION`。

正式 App 版本如 `0.1.0` 对应 CFBundleShortVersionString；每次上传递增的构建号对应 CFBundleVersion。二者独立。本文用 Codemagic 的 PROJECT_BUILD_NUMBER 加偏移量生成构建号。[S5]

## 6 首次在云端创建 iOS 工程

本文统一采用 CocoaPods 路线，便于明确使用 `App.xcworkspace`。Capacitor 8 默认是 SPM，首次创建时需要显式传入 `--packagemanager CocoaPods`。如果决定使用 SPM，应同步调整工程路径和流水线，不要混用两套操作。[S6]

### 6.1 连接仓库

1. 登录 Codemagic，添加应用，连接 GitHub。
2. 授权目标私有仓库，选择实际的构建分支。
3. 采用 codemagic.yaml 配置方式，不使用 Flutter 专用流程。
4. 在应用环境变量设置中新建变量组 `sleep_ios_public`。
5. 在组内设置 `VITE_API_BASE` 为实际 HTTPS API 根域名，不带末尾斜杠和 `/v1`；再设置 `VITE_AUDIO_BASE` 为人声音频地址，通常是 `<API 根域名>/v1/audio`。服务器见[国内云服务器部署](../国内云服务器部署.md)。如果只是先验证编译，可以暂填 `https://api.example.com`，但这样打出的包连不上后台。
6. 仓库根目录的 `codemagic.yaml` 已是首次生成配置，提交并推送选定分支。

本文两份 YAML 是替换使用的独立根配置。要同时保留多个工作流，可以合并同一 `workflows` 映射下的不同键，不能简单拼接两个顶层 `workflows`。

### 6.2 首次生成配置

配置文件：仓库根目录 `codemagic.yaml`，与 [templates/codemagic-bootstrap.yaml](templates/codemagic-bootstrap.yaml) 内容相同。它不需要 Apple 账号，不签名、不上传 App；用途是在云端生成工程、接入 Swift 代码、输出 ZIP，再做一次模拟器编译。运行前必须已把 `@capacitor/ios` 依赖、锁文件、`apps/client/ios-native` 和 `tools/ios-apply-native.mjs` 推送到分支。

模拟器编译失败时，修改 Swift 后重新运行即可。此时 ZIP 不必取回。

`xcode: latest` 用于首次建立基线，意味着镜像会变化。首次成功后应记录实际 Xcode 和 CocoaPods 版本，在后续稳定流水线固定兼容版本。不要选 edge/beta 镜像作为默认发布环境。

`test ! -d apps/client/ios` 是防误覆盖检查：仓库已有 iOS 工程时，该工作流应停止，改用日常构建配置。

### 6.3 取回并保存工程

1. 手动运行 `ios-bootstrap`，确认使用正确分支。
2. 在构建产物中下载 `ios-bootstrap.zip`。
3. ZIP 内顶层是 `ios`，应解压到 `apps/client`，最终形成 `apps/client/ios`。
4. 检查是否存在 `ios/App/App.xcodeproj`、`ios/App/App.xcworkspace`、Podfile、Podfile.lock 和 App 源文件。
5. 保存工程、workspace、锁文件和原生源码到 Git；不提交 Pods、build、DerivedData、用户个人 Xcode 状态和签名私钥。工程自带的 `ios/.gitignore` 已排除其中大部分。
6. 确认模拟器编译通过。工程里的 Swift 文件指向 `apps/client/ios-native/SleepAudio`，不要把它们复制进 `ios` 目录。
7. 工程进入仓库后，`ios-bootstrap` 会被 `test ! -d apps/client/ios` 挡住。此后用根目录的 `ios-compile` 工作流验证修改，它同样不需要 Apple 账号。

工程不能每次重新生成，否则容易丢失插件、target 设置、后台配置和图标。Windows 解压后检查目录层级，避免误形成 `apps/client/ios/ios`。

## 7 在 Apple 后台创建 App

### 7.1 注册 Bundle ID

登录 Apple Developer 账号，进入 Certificates Identifiers and Profiles。在 Identifiers 中创建明确的 App ID，平台选择与 iOS App 匹配，Bundle ID 使用已决定的唯一标识。当前 `com.sleepmvp.app` 只是源码中的配置，不能据此认定 Apple 后台已注册或一定可用。

按真实功能选择 capabilities。后台音频需要工程中的会话和 Info.plist 配置；它与推送、应用内购买等能力不是一回事，不需要为了播放声音随意开启无关能力。

### 7.2 创建 App Store Connect 记录

进入 My Apps，新增 App，选择 iOS，填写名称、主要语言、Bundle ID 和内部 SKU。记录生成的 App Apple ID。确认 Apple 账号所属团队与后续签名团队一致，并处理账号中尚未接受的必要协议。

App 记录、Xcode Product Bundle Identifier 和 Capacitor appId 三处保持一致。更换 Bundle ID 应作为一次明确的项目配置变更处理。

## 8 配置 API 集成和签名

### 8.1 创建专用 API Key

在 App Store Connect 的 Users and Access → Integrations → App Store Connect API 中创建团队 API Key。若入口或权限不可用，由账户持有人检查是否需要申请 API 访问。

使用专用名称如 `sleep-codemagic`，标准签名与上传流程选择有相应权限的 App Manager 角色。保存 Key ID、Issuer ID 和只可下载一次的 `.p8` 文件；不要把 Apple ID 密码交给构建脚本。[S3]

### 8.2 添加到 Codemagic

进入 Codemagic 的账号或团队设置，找到 Team integrations → Developer Portal → Manage keys。添加名称为 `sleep-appstore` 的集成，填写 Issuer ID、Key ID 并上传 `.p8`。界面名称可能因版本变化略有不同，按 Developer Portal 和 App Store Connect 集成含义定位。

YAML 中 `integrations.app_store_connect` 引用的是此处的集成名称，不是 App 名称、Team ID 或 Key ID。[S4]

### 8.3 准备 Distribution 证书

在 Code signing identities 的 iOS certificates 中生成 Apple Distribution 证书；按界面下载并安全备份包含私钥的证书及密码，再按要求上传或获取到 Codemagic 签名库中。

如果已有有效的 `.p12`，可以上传复用。仅有 Apple 网站下载的 `.cer` 不等于拥有对应签名私钥。证书数量达到限制时，先确认现有证书用途；不要为解决报错直接撤销其他 App 使用的证书。

### 8.4 准备 App Store 分发描述文件

在 Apple Developer 的 Profiles 中，创建用于 App Store Connect 分发的 profile，选择正确 Bundle ID 和上一步的 Distribution 证书。下载 `.mobileprovision`，在 Codemagic 的 iOS provisioning profiles 中上传，或通过界面的 Fetch profiles 获取已有文件。

核对：team、Bundle ID、有效期、profile 类型和配套证书匹配。TestFlight 使用 App Store 分发类型，不使用 development 或 ad_hoc。变更 capabilities 或更换证书后，重新生成对应 profile。[S3]

## 9 配置日常签名构建

### 9.1 使用前提

- iOS 工程已保存到仓库，CocoaPods 工程路径为 `apps/client/ios/App/App.xcworkspace`。
- Xcode scheme 为 `App`，可被共享并用于 Archive；若不同，修改模板。
- SleepAudio Swift 文件已加入 App target 并完成注册。
- API 来源、HTTPS 和 iOS 构建模式已完成适配。
- Codemagic 中有 `sleep-appstore` 集成、匹配签名材料和 `sleep_ios_public` 变量组。
- Info.plist 的版本值与 Xcode 版本设置可以通过 agvtool 正确更新；检查 Apple Generic Versioning 设置。

配套文件 `codemagic-ios.yaml` 包含完整日常构建模板。把其中的 `ios-testflight` 合并到根目录 `codemagic.yaml` 的 `workflows` 下（与 `ios-compile` 并列），修改必要字段后提交。模板默认只上传，不自动送外部 Beta 审核或 App Store 审核。

### 9.2 字段说明

| 字段 | 初始值 | 何时修改 |
|---|---|---|
| instance_type | mac_mini_m2 | 需要更快构建且接受费用变化时 |
| node | 24 | 与项目依赖和锁文件兼容时固定 |
| xcode | latest | 首次成功后固定已验证的镜像版本 |
| app_store_connect | sleep-appstore | 必须与 Codemagic 集成名一致 |
| bundle_identifier | com.sleepmvp.app | 使用正式确认的 Bundle ID |
| APP_VERSION | 0.1.0 | 发布新的产品版本时 |
| BUILD_NUMBER_OFFSET | 0 | 从其他 CI 迁移、原计数低于已上传构建时 |
| XCODE_SCHEME | App | 工程 scheme 不同或使用 flavor 时 |

### 9.3 完整日常构建模板

```yaml
workflows:
  ios-testflight:
    name: Sleep iOS signed upload
    instance_type: mac_mini_m2
    max_build_duration: 60
    integrations:
      app_store_connect: sleep-appstore
    environment:
      node: 24
      xcode: latest
      cocoapods: default
      ios_signing:
        distribution_type: app_store
        bundle_identifier: com.sleepmvp.app
      groups:
        - sleep_ios_public
      vars:
        APP_VERSION: "0.1.0"
        BUILD_NUMBER_OFFSET: "0"
        XCODE_SCHEME: App
    scripts:
      - name: Check prerequisites
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR"
          : "${VITE_API_BASE:?Set VITE_API_BASE in sleep_ios_public}"
          : "${VITE_AUDIO_BASE:?Set VITE_AUDIO_BASE in sleep_ios_public}"
          node -e 'const u = new URL(process.env.VITE_API_BASE); if (u.protocol !== "https:" || u.pathname !== "/" || u.search || u.hash || u.username || u.password) throw new Error("Use an HTTPS API origin");'
          test -f apps/client/ios/App/App.xcodeproj/project.pbxproj
          test -f apps/client/ios/App/Podfile
          grep -q SleepAudioPlugin.swift apps/client/ios/App/App.xcodeproj/project.pbxproj
          grep -q UIBackgroundModes apps/client/ios/App/App/Info.plist
      - name: Fetch packaged sounds from Git LFS
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR"
          # TODO (2026-12-25): audio is no longer in the repository, so this step finds nothing. Replace it with another source before building.
          # Only the looping sounds the app packages (about 140 MB). Spoken audio is downloaded by the app from the server and is not needed here;
          # the repository holds over 10 GB of LFS. The build itself fails if any packaged sound is still a pointer or does not match its SHA-256.
          git lfs install --skip-smudge
          git lfs pull --include="$(node tools/audio-index.mjs --lfs-include)"
      - name: Install dependencies
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR"
          # The client build needs no install scripts, and skipping them avoids compiling the API's better-sqlite3.
          npm ci --ignore-scripts
      - name: Build web and sync iOS
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR"
          export VITE_APP_VERSION="$APP_VERSION"
          npm run build --workspace @sleep/client -- --mode ios
          cd apps/client
          npx cap sync ios
      - name: Set version and build number
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR/apps/client/ios/App"
          build_no=$((PROJECT_BUILD_NUMBER + BUILD_NUMBER_OFFSET))
          agvtool new-marketing-version "$APP_VERSION"
          agvtool new-version -all "$build_no"
      - name: Apply signing profiles
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR/apps/client/ios/App"
          xcode-project use-profiles
      - name: Archive and export IPA
        script: |
          set -euo pipefail
          cd "$CM_BUILD_DIR/apps/client/ios/App"
          xcode-project build-ipa \
            --workspace App.xcworkspace \
            --scheme "$XCODE_SCHEME"
    artifacts:
      - apps/client/ios/App/build/ios/ipa/*.ipa
      - /tmp/xcodebuild_logs/*.log
    publishing:
      app_store_connect:
        auth: integration
        submit_to_testflight: false
        submit_to_app_store: false
```

模板会在构建环境中安装匹配的签名材料，并把生成的 IPA 上传 Apple。实际 IPA 路径需要以第一次成功日志为准；若工具版本输出路径不同，应同步修改 artifacts，避免导出成功却找不到产物。后续如需崩溃符号化，增加实际生成的 dSYM 产物保存规则。

`submit_to_testflight: false` 不禁止上传，也不等于 TestFlight 页面不会出现构建；它表示不自动提交 Beta 审核。首次上传后在 Apple 后台手动处理测试分组、出口合规及其他要求。[S4]

PROJECT_BUILD_NUMBER 是当前 Codemagic 应用的全工作流计数，跨多个 workflow 比单独 BUILD_NUMBER 更适合作为统一计数。若换 Codemagic 应用、重建计数或从其他工具迁移，应提高偏移量，确保新构建号高于已上传版本。避免同一 App 并行使用互不协调的上传流水线。[S5]

## 10 首次运行和日志检查

1. 在 Codemagic 选择正确应用和分支，重新扫描根目录的 `codemagic.yaml`。
2. 选择 `ios-testflight`，先手动启动，不启用每次 push 自动构建。
3. 确认拉取的 commit 是准备测试的版本，日志中的 Node 和 Xcode 版本符合预期。
4. 分别检查安装依赖、网页构建、Capacitor 同步、版本更新、签名和 Archive 各阶段。
5. 导出后确认构建产物中有非空 IPA，发布日志显示 Apple 接收。
6. 到 App Store Connect 检查对应版本和构建号，等待 Apple 完成处理。
7. 保存 commit、版本、构建号、云端日志链接和测试结果，便于重现问题。

不要只看主工作流的绿色成功状态。构建、上传、Apple 处理、Beta 审核和测试者获得访问权限是不同阶段。自动提交测试审核等后处理也可能独立失败。

## 11 用 TestFlight 安装和分发

### 11.1 自己先做内部测试

在 App Store Connect 的 TestFlight 中选择 iOS 构建，完成页面要求的合规问答。加密出口合规应根据实际使用的技术和 Apple 指引回答，不能为了消除提示统一填“不使用加密”。

创建内部测试组，把具备适当 App Store Connect 权限和 App 访问权限的账号加入，再分配构建。iPhone 安装 TestFlight，使用受邀账号接受邀请并安装。[S9]

### 11.2 邀请朋友做外部测试

普通测试用户走外部测试组，不必给予开发后台权限。填写 Beta 描述、联系信息、测试说明；有登录功能时提供审核可用的测试账号和操作步骤。

按 Apple 要求提交适用的 Beta 审核。通过后再用邮件邀请或公开链接分发，不预先承诺审核时长。首次外部分发通常需要更多人工配置。[S10]

### 11.3 稳定后开启自动提交

已有外部测试组并完成必要信息后，可将发布块改为：

```yaml
publishing:
  app_store_connect:
    auth: integration
    submit_to_testflight: true
    beta_groups:
      - sleep-external
    submit_to_app_store: false
```

测试组名必须已在 Apple 后台存在并匹配。这段代表自动提交 Beta 审核及相关后处理，不保证立即获批。不要将构建导出为 TestFlight Internal Testing Only 后，再期待同一个包能用于外部测试或正式商店提交。

正式上架另需完整的商店资料、隐私说明、截图、审核信息和 App Store 审核。TestFlight 成功不等于正式发布完成。

## 12 眠屿真机验收清单

每轮测试记录 iPhone 型号、iOS 版本、App 版本、构建号和网络环境。音频应覆盖至少一个完整的实际定时周期，不能只把计时缩到几秒就判定通过。

| 场景 | 验收要点 |
|---|---|
| 首次安装与启动 | 不白屏；无 SleepAudio 未实现错误；资源完整 |
| 单轨播放 | 能开始、暂停、恢复和停止；状态与界面一致 |
| 三轨混音 | 各轨增益独立；切组合不重叠失控 |
| 循环播放 | 检查循环接缝、长时间播放和内存占用 |
| 锁屏与后台 | 锁屏或切出后继续播放；恢复界面状态准确 |
| 定时停止 | 15、30、60 分钟按规则停止；后台时仍正确 |
| 系统中断 | 来电、闹钟或其他 App 播放后符合恢复策略 |
| 耳机与蓝牙 | 插拔和切换路由不会突然外放或状态错乱 |
| 锁屏控制 | 系统播放控件及元数据与实际行为一致 |
| 账号接口 | 注册、登录、退出和恢复流程可用 |
| 收藏与同步 | 重启后数据保持；跨端同步符合规则 |
| 弱网与离线 | 包内声音行为合理；接口失败不导致崩溃 |
| 推荐服务 | 服务失败有回退；客户端不含服务端密钥 |
| 重新安装与升级 | 数据与登录状态符合设计；不覆盖真实账号数据 |

记录“通过、失败、待验证”和复现步骤。模拟器无法替代真实设备的后台、蓝牙、来电和锁屏验收。

## 13 常见故障排查

| 现象 | 优先检查 | 处理方向 |
|---|---|---|
| npm ci 失败 | package-lock 与 package.json 是否一致；macOS 原生依赖 | 在兼容环境重建并提交锁文件；不以 npm install 掩盖锁不一致 |
| 找不到 ios 平台 | 同版本 ios 包是否提交；首次工程是否取回 | 完成 bootstrap 和目录检查 |
| 找不到 App.xcworkspace | 是否实际用了 SPM；Pods 同步是否成功 | 统一包管理器，检查 cap sync 日志 |
| No profiles found | profile 类型、Bundle ID、证书私钥、团队 | 修正签名材料并检查有效期 |
| 签名证书创建受限 | 是否已有足够数量的有效证书 | 优先复用含私钥的证书，不随意撤销 |
| API 返回 401 或 403 | API 地址、token、Origin、OPTIONS | 同时检查前端配置和服务端日志 |
| 插件 not implemented | 插件名、Swift 注册、target 成员关系 | 修复 iOS 插件实现并重新编译原生包 |
| 锁屏后停止 | 音频会话、后台模式、原生播放器和中断处理 | 真机复现，检查会话状态，不只改 JS 计时器 |
| 构建号已使用 | PROJECT_BUILD_NUMBER 是否重置或与其他 CI 冲突 | 调高偏移量或统一构建号管理 |
| 上传失败 401 | API Key ID、Issuer、私钥、权限、团队 | 更新 Codemagic 集成，检查 Apple 协议状态 |
| 上传成功但看不到 | 正确的 App、平台、构建号和处理状态 | 检查 Apple 邮件及处理错误，避免盲目重传 |
| 能看到构建但不能安装 | 测试组分配、账号权限、合规和审核 | 在 TestFlight 完成相应操作 |
| 音频缺失或体积异常 | Git LFS 指针、资源路径、打包清单 | 核对云端 checkout 与包内实际资源 |

排查只收集必要日志。不要打印全部环境变量、私钥、Authorization 请求头或用户数据库。请求帮助时提供失败阶段、错误片段、commit、工具版本和已排除项。

## 14 成本与云租 Mac 的取舍

按查询时 Codemagic 个人计划，M2 构建每月有 500 分钟免费额度，超额 US$0.095/分钟。团队计划及 M4 计费不同；申请或更改账户类型前核对资格、税费和实际账单。[S2]

| 假设每次耗时 15 分钟 | 每月分钟数 | 个人 M2 超额构建估算 |
|---|---|---|
| 20 次 | 300 | US$0 |
| 40 次 | 600 | US$9.50 |
| 80 次 | 1200 | US$66.50 |

以上是示例，不包含 Apple 会员、业务 API 托管、远程租机、税费或其他增值服务。失败构建也可能消耗分钟数。前期手动触发、先在 Windows 做网页检查，能减少无意义构建。

需要 Xcode 桌面时，可短租 MacinCloud；查询时标示按天 US$4 起、托管 US$25/月起、带管理员权限的独享方案 US$49/月起。起价不保证是 Apple 芯片、不限时或指定 Xcode，购买前核对机器、镜像、依赖安装权限、地区延迟和自动续费条件。[S11]

把 iPhone 插进 Windows 不会自动连接到远程 Xcode。直接真机调试需要服务商明确支持的设备转发或其他方案；未确认前按 TestFlight 分发测试规划。可以通过 Codemagic 构建，再在本地 iPhone 测试，无需 USB 转发。

建议：先做一次工程生成和一次签名上传，验证技术路线；随后集中完成音频适配与真机验收。若每周都需要反复使用 Xcode 查问题，再评估本地 16GB Mac mini。无需为了第一次云构建先购买 MacBook Neo。

## 15 每次发包操作卡

1. 明确这次要验证的功能，检查工作区改动和目标分支。
2. 在 Windows 完成本次适用的类型检查、网页构建和必要测试。
3. 更新产品版本或发布说明；确认 API 仍在线。
4. 精确提交需要的源码和资源，检查没有密钥或数据库，推送选定分支。
5. 在 Codemagic 手动选择分支和 ios-testflight，记录 commit。
6. 依次检查依赖、网页、同步、原生编译、签名和上传日志。
7. 在 Apple 后台核对版本与构建号，处理要求并分配测试组。
8. 在 iPhone 安装并执行对应测试，保存结果和问题复现步骤。
9. 若失败，根据失败阶段修复，重新构建；不要用旧包冒充新版本。
10. 检查构建额度与账单。稳定后再决定是否开启 push 自动触发。

## 16 实施任务与验收记录

- [ ] Apple Developer Program 已有效开通，团队与协议状态正常。
- [ ] Bundle ID 和 App Store Connect 记录已创建，字段已记录。
- [ ] ios 依赖和锁文件已提交，Capacitor 版本兼容。（已改好，待提交）
- [x] bootstrap 成功，iOS 工程已取回并保存到仓库。
- [ ] Swift SleepAudio 已实现、注册并加入正确 target。（代码和接线脚本已写好，待云端编译）
- [ ] 后台音频与原生计时正确实现。（代码已写好，待真机验收）
- [x] Vite iOS 模式、版本显示和 HTTPS 地址校验已调整。
- [ ] API 来源、预检和 Bearer 登录已在 iPhone 验证。（后端测试已覆盖，待真机验证）
- [ ] Codemagic API 集成、证书私钥和 profile 均有效。
- [ ] 日常构建模板已按真实路径和 scheme 修改。
- [ ] 首次云端签名构建成功，IPA 已上传 Apple。
- [ ] TestFlight 内部安装成功，核心功能完成一轮真机验收。
- [ ] 外部测试资料已补全，适用的 Beta 审核与邀请已完成。
- [ ] 已记录成功工具版本、commit、构建号、测试结果和成本。

执行日期：________  执行人：________  Git commit：________  
App 版本：________  构建号：________  iPhone 与 iOS：________  
云端构建记录：________  验收结论与未解决问题：________

## 17 官方参考资料

下列来源用于核对平台能力和配置语法，价格、UI 路径和镜像可随时间变化。项目状态来自本次只读源码检查。模板属于项目实施示例，尚未执行真实 Apple 签名或上传验收。

- [S1 Apple Developer Program 会员](https://developer.apple.com/programs/whats-included/)
- [S2 Codemagic 价格与个人额度](https://docs.codemagic.io/billing/pricing/)
- [S3 Codemagic iOS 签名与证书配置](https://docs.codemagic.io/yaml-code-signing/signing-ios/)
- [S4 Codemagic App Store Connect 发布](https://docs.codemagic.io/yaml-publishing/app-store-connect/)
- [S5 Codemagic 自动构建号](https://docs.codemagic.io/knowledge-codemagic/build-versioning/)
- [S6 Capacitor 开发环境与 CocoaPods 选项](https://capacitorjs.com/docs/getting-started/environment-setup)
- [S7 Capacitor iOS 原生插件](https://capacitorjs.com/docs/plugins/ios)
- [S8 Apple 音频播放会话与后台模式](https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback)
- [S9 Apple TestFlight 内部测试](https://developer.apple.com/help/app-store-connect/test-a-beta-version/add-internal-testers/)
- [S10 Apple TestFlight 外部测试](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/)
- [S11 MacinCloud 当前套餐选择](https://checkout.macincloud.com/select)
- [S12 Codemagic Capacitor 构建示例](https://docs.codemagic.io/yaml-quick-start/building-an-ionic-app/)

## 18 项目内文件与使用说明

本指南位于 `docs/deployment/ios-cloud/README.md`，两份配套配置在同目录的 `templates` 中：

- [首次生成 iOS 工程](templates/codemagic-bootstrap.yaml)：在云端创建工程、接入 Swift 代码并做模拟器编译，输出可取回的源码 ZIP。工程已取回，这一份仅在需要从头重建时使用。
- [日常签名构建与上传](templates/codemagic-ios.yaml)：完成签名配置后，把 `ios-testflight` 合并到根目录 `codemagic.yaml`，替换集成名称、Bundle ID 和其他真实配置；不要直接拼接两个顶层 workflows。

iOS 相关代码：`apps/client/ios-native`（Swift 与图标）、`tools/ios-apply-native.mjs`（工程接线）、`tests/unit/ios-native.test.ts`（用 Capacitor 真实模板检查接线）。

目前尚未创建 Apple 资源、触发 Codemagic 或发布 iOS 内测包，Swift 代码也没有编译过。实施和真机验收仍需按清单执行。
