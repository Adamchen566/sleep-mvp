# 眠屿安卓内测包

文件：`眠屿-release.apk`（不进 Git，用 `npm.cmd run android:release` 生成；签名密钥在 `D:\sleep-keys`）。

- 包名：com.sleepmvp.app。打开 App 的“菜单”，最下面显示版本号，用来确认手机上装的是哪一版。
- 旧的 `眠屿-debug.apk` 已删除：它是修复前的调试包，签名和正式包不同。

## 第一次从调试包换成正式包

调试包和正式包签名不同，不能覆盖安装。手机上先卸载旧的“眠屿”，再安装 `眠屿-release.apk`。之后的正式包都用同一把密钥签名，可以直接覆盖安装。

## 当前的包（2026-11-16）

`眠屿-release.apk` 和 `眠屿-1.7.apk` 是 1.7（versionCode 8），约 84 MB：自然声、噪音和 ASMR 共 57 条在包内（环境声 96 kbps），人声从 `https://api.jiashao.tech` 下载。`眠屿-1.6.apk` 是 151 MB 的上一版。分发前要真机验收。

`眠屿-1.5.apk` 没有发给过任何人，可以不再使用。
