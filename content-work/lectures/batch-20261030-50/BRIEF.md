> 2026-10-31用户已恢复长稿续作。25类15分钟稿已完成，本轮补齐60分钟档；以CURRENT_SCOPE.md及C:/Users/Administrator/Documents/Codex/sleep-long-20261031/BRIEF.md为当前分工。

# 本批50篇写作委托

用户明确授权按白名单25细类，每类新增15分钟与60分钟各一篇，并授权子代理并行撰写、主代理统一审校。每次领一个领域，完成两篇；不得自行缩减数量或交提纲代替正文。

先读 `D:/sleep/sleep-mvp/content-work/AGENTS.md`、`lectures/助眠内容设计.md`、`lectures/选题白名单.md`，使用 `C:/Users/Administrator/.codex/skills/humanizer-zh/SKILL.md` 做中文审稿。任务分类、建议题目、目录见本目录 fields.json。可在同一领域内微调题目，但须独立于已有稿。

每篇新建 UTF-8 txt 到 `lectures/scripts/<folder>/batch50-<field>-15.txt` 或 `batch50-<field>-60.txt`。每次先完成15再完成60，均需实测汉字数：15档正文（不含结构标记）2750—2900汉字；60档10900—11300汉字。普通稿按186汉字/分粗估，不能用重复段落、复制旧稿、公共填充段落或延长静音凑数。若不足需补充与主题有关的独立场景、过程、观察和细节。60档分4—5个自成一体章节，每章有安静收束，全文仍只用一组 `[入场] [主体] [渐弱]` 标记，章节名写成自然过渡句，不用新的控制标记。末尾渐弱约四分之一字数，按较多停顿接近三成时长，不再新增知识、人名、年份与数字。

首个可朗读句必须是具体hook，下一段立即AI撰写/合成语音声明，再说清知识还是原创虚构。hook在主体得到回应，不靠恐惧、威胁、夸大或悬置结局。稿件从文本直接合成，无Markdown标题、星号、引用列表、来源URL或舞台提示混入。正文要成篇、连贯、适合闭眼听。中文自然，保留必要节奏与重复，不机械堆短句与人生金句。

知识稿：检索并实际打开3—5个可靠一手来源，事实少而准，不拼造出处；用自己语言叙述。想象导览场景必须明确区分，不能以大量泛用景物替代领域知识。另写每篇 `.facts.md`，列关键主张对应来源、检索状态、推断/想象界限、人工事实核查待进行。不同篇可共用真实来源，不能整篇复制。涉及睡眠只科普，不给健康干预建议，不承诺治疗或一定入睡。经济不联系当前投资与个人财务。宗教仅思想史文化史。

故事/慢旅行：原创虚构，有完整过程和结局，无现实人物冒充。悬疑刺激度2、怪谈3且仅主动选择，怪谈的异常在主体化解为自然、误会或温情。科技设定与虚构分开。另写每篇 `.review.md`，说明hook回应处、主线闭合、渐弱边界、待人工审阅，不宣称人工通过。

诗文：只选公版原文，注明作者和核验来源；不用现代译文或在世作者。二遍法可按仓库使用，但不得把重复正文算独立原创字数凑档；以不同作品及原创画面串联为主。

认知洗牌特殊：按中性独立画面、两三句描绘、8—12秒留白的本来结构写。不要强行写11000字再另加留白。先设计真实可执行节奏，按238汉字/分有效发声+明确场景数量×留白时长估15/60分钟，不能为了凑时长任意延长留白。认知洗牌正文仍保留三段标记，场景间正常空行；留白秒数放侧文件不混入朗读。不得声称现有工具已实现这些额外停顿。

夜间播报：原创虚构地名、明确非真实天气/班次，不给实际出行用途。格式可反复，条目和画面须有变化，不整段循环或同句换名机械凑长。可在短篇选海区、长篇选山间铁路，保持各篇自成一体。

每完成一领域，写 `batch-20261030-50/records/<field>.json`，数组含两条：content_id、title、kind、field、field_label、clc、clc_name、genre（适用时）、target_minutes、script_path（相对lectures）、review_path或facts_path（相对lectures）、han_chars、estimated_minutes、estimate_note、hook_first_sentence、tags、stimulation、source_urls、status（draft_awaiting_fact_review或draft_awaiting_editorial_review）、tts_status=not_generated、audio_path=null、ai_disclosure_in_text=true、generation、sha256。所有路径/统计须来自真实文件，不造。

不得修改共享 lectures/index.json 或其它代理目录，不动旧稿、旧音频、App、数据库、已存在工作。主代理统一合并索引。只写所分配领域正文、旁稿、records。先跑字数和基本结构检查再报告完成，不把篇幅短缺当成完成。最终简报只回两标题、真实字数、路径、主要来源/检查及任何真实限制，不粘贴全文。可用Python：C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe。不要使用外部AI API或再启动其他代理。

