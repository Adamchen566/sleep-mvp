# GitHub 私有仓库同步

仓库：https://github.com/Adamchen566/sleep-mvp 。归属已由用户确认为个人账号 Adamchen566；JiashaoC566 是学校账号，不作为本项目上传目标。仓库创建时已核对 PRIVATE 与管理员权限。

这是代码与资料的私有同步，不是运行中的网页/API部署。当前主工程是 `D:\sleep\sleep-mvp`，OPC仍为06，部署继续跳过。

## 同步范围

纳入源码、依赖锁、说明、MVP阶段/审批/测试记录、原始调研报告、素材及许可证据、现有安卓调试APK。APK、视频和Blender工程使用Git LFS；调研原件仅用于此私有仓库。2026-12-25起所有音频不再放进仓库，只留在本机，见[版本控制说明](版本控制说明.md)第5节。

排除.env/密钥、data中的真实账号与反馈数据库、数据库WAL/SHM、node_modules、.tools开发工具/缓存、构建中间产物及签名私钥。它不是家庭电脑所有数据的备份；这些本机配置和用户数据需独立保管。

## 本机后续手动同步

**日常提交已改按[版本控制说明](版本控制说明.md)执行，按路径添加文件，不再用下面的 `git add -A`。** 工作目录也已改为 `D:\sleep\sleep-mvp`。下面是首次同步时的记录。

在 D:\sleep 打开终端，修改完成后依次执行：

```powershell
git -c safe.directory=D:/sleep status --short
git -c safe.directory=D:/sleep add -A
git -c safe.directory=D:/sleep commit -m "Update sleep MVP"
git -c safe.directory=D:/sleep push
```

当前目录由迁移产生Git所有权提示，因此采用仅对当前命令生效的safe.directory例外；没有修改全局信任范围。没有变更时无需新建提交。

首次完整推送已成功，main已关联origin/main。验证记录见.opc/maintenance/2026-10-29/github-private-sync/first-sync-verification.json。Git凭据由本机GitHub CLI提供，不把token写入项目。若CLI切回学校账号，先执行gh auth switch --hostname github.com --user Adamchen566，再核对gh api user中的login。

本次不设置无人值守自动上传任务。以上命令由你主动执行，推送前检查新增文件与仓库隐私状态。不要使用force push来覆盖未知远端修改；在其他设备改过仓库时先获取并处理差异。

## 换电脑恢复

安装Git、Git LFS及Node，登录个人GitHub后克隆私有仓库并执行git lfs pull，然后npm.cmd ci。音频不在仓库里，要从本机备份拷回原来的位置，否则App没有声音。网页可从项目根npm.cmd run dev启动。网页直接下载ZIP可能只获得LFS指针；恢复APK和视频应安装Git LFS并执行git lfs pull。安卓构建工具需按本机路径重新准备；.env与真实运行数据库不会随克隆恢复。

Git LFS有账号级用量限制。仓库LFS曾到约12.7 GiB，超过免费的10 GB；2026-12-25把音频移出全部历史并重建了GitHub仓库，现在约184 MB，见[版本控制说明](版本控制说明.md)第5节。

正式签名APK用npm.cmd run android:release生成到releases/android/眠屿-release.apk（不进Git），未通过真机锁屏验证；DeepSeek此前密钥返回401；人声由本地TTS离线配音，见[本地TTS环境](本地TTS环境.md)。仍以当前实际证据为准。
