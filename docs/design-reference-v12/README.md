# 眠屿网页源码

这是当前已发布版本的独立源码备份。包含左上角 Logo 与“眠屿”、下雨／篝火／翻书气泡、“白噪音”，以及底部“调整气泡大小，调节音轨音量”。

在线网页：https://sleep-island-bubbles.dearcloud35.chatgpt.site/
源码版本：d4a06b94f4754dbab31a7af4eba6a48670e5351e
设计文档版本：1.2

## 本地查看

安装 Node.js 后，在此文件夹打开终端，执行：

    npm start

浏览器打开 http://127.0.0.1:4173 。网页本身不需要安装依赖即可运行。不要直接双击 HTML，因为 JavaScript 模块和音频功能需要通过本地服务加载。

## 文件说明

- dist/index.html：网页结构。
- dist/styles.css、dist/minimal.css：基础样式与当前极简视觉。
- dist/app.js：气泡、音量、偏好、声音库与本地保存。
- dist/audio.js：真实可听的本地合成声音。
- dist/assets/：图标与授权文件。
- dist/design.html：可在本地服务中阅读的完整设计文档。
- docs/frontend-design.md：完整前端设计文档源文件。
- docs/verification.md：验收记录与已知限制。
- previews/：桌面与手机效果截图。
- server.mjs：本地预览服务。
- build-docs.mjs：设计文档生成程序。
- qa*.mjs：原验收脚本，引用本机 Codex 配套 Playwright 路径；其他电脑需要调整该路径及 Chrome 路径。

## 修改与检查

    npm run check

如需重新生成设计说明，先执行 npm ci，再执行 node build-docs.mjs。

## 能力范围

浏览器首次访问可能限制声音自动播放，首次触碰后启动。声音为本地合成纹理；登录与跨设备同步未接入；反馈通过草稿保存和文件导出完成。

此备份不包含依赖安装目录、Git 历史、账户凭证或站点发布身份，适合独立保存与后续开发。用户偏好保存在浏览器中，不在源码备份中。
