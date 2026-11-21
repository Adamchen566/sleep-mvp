# 可交付文件

- [安卓安装包](android/README.md)：自建分发版 APK、上架版 AAB 和 APK，以及 Google Play 的截图和置顶大图。安装包只在本机生成，不进 Git，也不代表已公开发布；商店素材进 Git。
- `server/mianyu-server.tar.gz`：服务端包，用 `npm.cmd run server:bundle` 生成，不进 Git。上传和重启见[国内云服务器部署](../docs/deployment/国内云服务器部署.md)。
- 这里只放软件。宣传片、图文等运营素材在仓库根目录的 [运营](../运营/运营手册.md) 文件夹，按平台（抖音、小红书、B站）和日期分目录。

网页构建产物在 apps/client/dist。localhost 仅供本机开发，不是外部测试链接。重新打包时核对版本和 SHA256，在[版本控制说明](../docs/development/版本控制说明.md)的发布记录里加一行。
