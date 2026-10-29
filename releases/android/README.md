# 眠屿安卓调试包

文件：[眠屿-debug.apk](眠屿-debug.apk)

- 包名：com.sleepmvp.app。
- 来源：此前已完成编译的 app-debug.apk；本次整理复制并核对，未重新构建。
- 大小：144257024 字节。
- SHA256：53c9f75bfc3e36760c8c2bf20c8a7a50b649ef0a95b088e2dc6a7623f16fb1a2。
- 限制：未通过安卓真机锁屏/中断/后台及联网验证；API 相对地址尚未完成手机到后台的正式连接。不是可直接对外宣称完整可用的发布包。

手机连接后可手动安装，或用本机 Android SDK 的 adb install -r 指定此文件。后续重新编译入口是项目根 npm.cmd run android:debug，原输出 apps/client/android/app/build/outputs/apk/debug/app-debug.apk 会重新生成；验证后再更新本交付副本。

原生构建日志和当时的定时测试结果保存在 .opc/stages/06/evidence/android-original-build，不以保留旧包代替真机验证。
