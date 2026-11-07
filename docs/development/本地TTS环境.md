# 眠屿本地 TTS 环境

为睡前讲堂生成配音用的本地环境，2026-10-29 部署。

| 项目 | 内容 |
| --- | --- |
| Python 环境 | `.venv`（Python 3.11，独立于系统 Python） |
| PyTorch | 2.11.0 + CUDA 12.8，来自 download.pytorch.org |
| TTS 包 | `qwen-tts` 0.1.1（PyPI，Qwen 官方），依赖 transformers 4.57.3 |
| 模型 | `models/Qwen3-TTS-12Hz-1.7B-Base`（克隆）、`models/Qwen3-TTS-12Hz-1.7B-VoiceDesign`（按描述设计音色）、`models/Qwen3-TTS-Tokenizer-12Hz`（独立分词器；两个模型各自已自带一份，这份目前没有用到） |
| 许可 | 三个模型均为 Apache-2.0，模型卡副本存放在 `sleep-mvp/content-work/evidence/tts-models/` |
| 显卡 | RTX 4060 Ti 8GB；单个模型加载后约 4.2GB，生成时峰值约 4.8GB |
| 速度 | 每秒音频约需 1.4 到 1.9 秒生成时间，15 分钟的一集约 25 分钟 |

没有安装 flash-attn（Windows 上编译困难），用的是 PyTorch 自带的 SDPA 注意力，速度会慢一些，但结果相同。

运行时会提示 `SoX could not be found`，这是 `sox` 这个 Python 包的提示，不影响生成。

## 日常使用

把讲稿 txt 拖到 `sleep-mvp/content-work/生成讲堂配音.bat` 上即可。也可以在 content-work 目录里运行命令，说明见 `sleep-mvp/content-work/tools/tts_qwen.py` 开头。

批量配音按 `content-work/lectures/配音分配.json` 进行，命令、断点续跑、每遍时长上限和当前进度见[配音交接](../../content-work/lectures/配音交接.md)。2026-11-04 已用这套环境配完 81 篇。显卡只有 8GB，一次只跑一个配音任务。

## 重建环境

```bash
python -m venv .venv
.venv\Scripts\python -m pip install torch torchaudio --index-url https://download.pytorch.org/whl/cu128
.venv\Scripts\python -m pip install qwen-tts huggingface_hub
```

模型可以用 `huggingface_hub.snapshot_download` 下载到 `models/<模型名>`。
