# 实际软件代码

- client/src：React 界面、气泡操作、播放适配器、偏好与本地存储。App.tsx 接到 BubbleApp.tsx。
- client/public/content-test：当前接入的声音、文稿和组合资源；不直接改其来源/审核历史。
- client/android：原生安卓工程，包含后台播放和定时服务。
- client/dist：网页构建结果，npm.cmd run build 可重新生成。
- api/src：本机后台，账号/同步/反馈/额度/DeepSeek 推荐；数据写到根目录 data，不放在代码目录。

从项目根使用 npm.cmd run dev，不分别双击 TS/HTML 文件。安卓联网桥接与真机可靠性仍需验证。
