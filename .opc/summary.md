# 当前交接摘要

更新：2026-11-20 晚。2026-11-20 起按 opc-mvp 关口流程推进（`~/.claude/skills/opc-mvp`）。旧摘要全文在 [history/summary-20261120.md](history/summary-20261120.md)。

- **当前关口**：G3 构建与质量，running，还没提交审批。G0–G2 由 00–05 的旧批准对应。
- **Adam 11-20 晚的决定**（原话见 policy.md）：Google Play 公开上架不算完成标准，要补国内上架前置条件的调研；iOS 要做，等 Apple 开发者账号；工时上限只作参考。
- **待 Adam 决定**：首版范围冻结，以及和规格不一致的地方（检查结果已在聊天里给出）；iOS 是否按 reopen 回 G0 复核。
- **G1 缺口**：「5 人 × 7 晚」并入 G4 内测（08）。
- **代码现状**：1.10（versionCode 11），`main` 已全部推送，工作区干净。`npm test` 118 项通过（11-20）。安卓分成自建分发版（`direct`）和上架版（`play`），包名改为 `tech.jiashao.mianyu`。上架版 AAB 和 APK 已打包；1.10 的自建分发版还没打。没有任何真机验收。
- **服务器**：腾讯云香港 `https://api.jiashao.tech`，11-20 部署了 `7d346e1` 的服务端（隐私政策、用户协议、账号删除页、夜聊）。发布给已装用户的安装包仍是 1.7（旧包名 `com.sleepmvp.app`）。
- **上架**：Adam 在 11-20 直接推进 Google Play。开发者账号已注册，身份验证等 4 项待 Adam 完成，应用还没创建。步骤和素材见 `docs/deployment/Google Play上架.md`。
- **流程上没对齐的**：Play 封闭测试要把包发给外部测试者，按 policy.md 这属于 G4，要先批准 G3 并单独授权。G3 还没提交。开封闭测试之前要让 Adam 明确这一点。
- **G3 剩余**：真机按清单验收 1.10 → 把和规格不一致的地方（5 轨、1 位密码、气泡首页、字号触控、REQ-07 和 REQ-15 不做）写成差异记录给 Adam 决定 → 重写 06 的 approval.md（现稿停在 10-28）→ 07 test-report → 提交 G3 审批。装 gh、跑 setup-matt-pocock-skills、把剩余工作拆成票这三步也还没做（本机没有 gh）。
- **工时**：没有记录。Adam 11-20：“不卡死我的工时”，上限只作参考。
- **下一步**：等 Adam 定范围；做国内上架前置条件调研（`/research`），补 G0 缺口；给 Adam 真机验收清单。
