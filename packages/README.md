# 共享模块

contracts/src 定义前后端/音频适配器共用的数据格式；playback/src 保存播放与定时基础规则。它们由主工程自动引用，无需单独启动。

不要为了整理目录改动包名或路径；node_modules 里的 workspace 链接依赖当前布局。
