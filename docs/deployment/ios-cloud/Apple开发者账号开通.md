# Apple 开发者账号开通步骤

更新：2026-11-16。开通后才能签名 iOS 包和使用 TestFlight。账号、付款和身份验证都要你本人完成，我不能代办。费用和界面以 Apple 当时显示的为准。

## 1. 先选账号类型

| | 个人 | 公司/组织 |
| --- | --- | --- |
| 需要 | 本人证件 | 营业执照、邓白氏编码（D-U-N-S）、有权签约的人 |
| 开通时间 | 通常 1–2 天，快的当天 | 一到数周 |
| App Store 上显示的开发者 | 你的本名 | 公司名 |
| TestFlight 内测 | 可以 | 可以 |

**建议先用个人账号**，首次内测够用。以后要以公司名上架，可以联系 Apple 把个人账号转成组织账号。

年费 99 美元，按账号所在地区的本币收取。

## 2. 准备

- 一个 Apple ID，**资料里的姓名必须是证件上的真实姓名**，不能用昵称或公司名。
- Apple ID 已开启双重认证。
- 一台登录了这个 Apple ID 的 iPhone 或 iPad（用 App 注册最顺，身份验证要拍证件）。
- 证件：身份证、护照或驾照，和 Apple ID 的地区对应。
- 一张能付年费的银行卡。

Apple ID 的国家或地区决定了合同主体、收费货币和税务信息，开通后很难改。你人在澳洲、测试者在国内，这两种地区的账号都能把 TestFlight 发给国内用户；选和你证件、银行卡一致的那个。

## 3. 注册（用 iPhone 上的 Apple Developer App）

1. 在 App Store 安装 **Apple Developer**。
2. 打开后点“账户”，用你的 Apple ID 登录。
3. 点“现在注册”（Enroll Now），阅读并继续。
4. 填写个人信息：法定姓名、电话、地址。
5. 按提示拍摄证件正反面，完成身份验证。
6. 实体类型选“个人/个人独资”（Individual / Sole Proprietor）。
7. 阅读并同意许可协议。
8. 确认年费并付款。这是自动续期订阅，可以在 Apple ID 的订阅里关闭续期。

没有 iPhone 时，可以在 https://developer.apple.com/programs/enroll/ 用网页注册，身份验证可能改为人工审核，会慢一些。

## 4. 等待和确认

- 付款后会收到确认邮件。多数个人账号在 48 小时内开通。
- 开通后登录 https://developer.apple.com/account ，“会员资格详细信息”里能看到 **Team ID** 和到期日。
- 再登录 https://appstoreconnect.apple.com ，如果提示有协议要同意，先同意。

超过两个工作日没有开通，或被要求补材料，在 https://developer.apple.com/contact/ 联系支持。

## 5. 开通后把这些记下来

| 项目 | 在哪看 | 用途 |
| --- | --- | --- |
| Team ID | developer.apple.com → 账户 → 会员资格 | 签名 |
| Apple ID 邮箱 | 你自己的 | 登录 App Store Connect |

**不要**把 Apple ID 密码、验证码发给任何人或写进仓库。构建用的是另外生成的 API Key，步骤在下一篇里。

## 6. 接下来

按 [Codemagic 构建与 TestFlight 发布](README.md) 第 7 节起做：注册 Bundle ID、创建 App 记录、生成 API Key、证书和描述文件。当前配置的 Bundle ID 是 `com.sleepmvp.app`，注册前确认要不要换成正式的名字，换了要告诉我同步改工程。

在那之前还有一件我这边的事：iOS 播放插件要先补上人声下载，否则 iOS 包里只有环境声。

## 参考

- Apple Developer Program 注册说明：https://developer.apple.com/programs/enroll/
- 注册帮助：https://developer.apple.com/help/account/membership/program-enrollment/
