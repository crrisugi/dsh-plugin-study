# Changelog

All notable changes to `dsh-plugin-study` will be documented in this file.

## [0.7.7] - 2026-12-07

### Added
- **Web 客户端一键直发、事件驱动刷新、紧凑工具视图与配图全屏灯箱（`src/client/`、`src/tools.ts`、`src/blueprint-store.ts`）**：
  - **推演课次一键直发 `1 / 2`**：接入 DSH 宿主 `sessions` 会话发送接口，将右侧栏「伴学脉络」推演中卡片的操作按钮由剪贴板复制升级为一键向当前会话直发 `1`（弹问题卡）或 `2`（进下一课），旧版宿主自动优雅回退复制；
  - **紧凑单行 `tool.call.toolview` 与事件驱动刷新**：为 `study_render_plot` 与 `study_sync_blueprint` 增补轻量 `presentationMeta` 及 `presentCall / presentResult`，在对话流展示零双图刷屏的紧凑工具状态条（含碰撞/归档告警折叠查看与「打开脉络栏」快捷入口），并通过 `uiConversation.events` 与工具完成事件即时触发侧栏刷新（轮询降频至 `30s` 兜底）；
  - **矢量配图全屏灯箱放大与暗色主题精调**：为侧栏矢量配图清单、回退讲义预览与绘图工具条统一提供零依赖全屏灯箱放大（支持 `Esc` 与遮罩点击关闭，重启回放支持从 `DSH_PLOT_TMP_DIR` 兜底读取临时 SVG），并补齐 `body[data-ds-dark-theme]` 状态色对比度及 `prefers-reduced-motion` 无障碍降级。

### Changed
- **热路径减法精修、配置外置 `~/.study/config.json` 与审图完整性底线同步（`assets/skills/`、`assets/workflows/`、`README.md`）**：
  - 同步上游 `study-skill` 声明式减法：将范式反馈四要素写池模板移出 `study/SKILL.md` 常驻热路径（统一归口显式 `/study-feedback`，支持 `~/.study/config.json` 的 `ledger_path` 本地入池），支持读取 `~/.study/config.json` 自定义 `profile_path` 与 `friction_pool_path`；
  - `assets/workflows/plotting.md` 如实表述为“绘图执行环境”，并合入“严禁为消除几何告警或美化构图擅自删改关键公式、方向关系或教学图元”底线；`scripts/lint-assets.mjs` 新增异构宿主私有微件协议拦截。

### Fixed
- **热力图 WCAG 对比度、全量归档 `--expect-cards all` 闭环与市场源索引修复（`assets/python/`、`src/tools.ts`、`scripts/generate-market-entry.mjs`）**：
  - 同步 `plot_helper.py` 热力图 sRGB 线性化与实测对比度选色修复及 `wrap_image_html` 浅底防暗色隐身加固；
  - 同步 `check_notes.py` 新增 `--expect-cards all`，并在 `study_sync_blueprint` 开启 `verifyArchive: true` 全量导出时默认传入 `all` 堵住缺课假绿漏洞；清理 `pyproject.toml` 残留项并修复 `generate-market-entry.mjs` 未打 Tag 时的版本回退条件。

## [0.7.6] - 2026-12-07

### Added
- **常规安装与运行问题反馈模板（`.github/ISSUE_TEMPLATE/bug_report.md`）**：新增免运行 `/study-feedback` 会话即可提报的常规安装、抽屉加载与环境报错模板；`assets/python/check_notes.py` 同步新增无法识别计划行时的异常蓝图核对提醒。

### Changed
- **同源伴学规程精修、单课体量拆细与判题取证加固（`assets/skills/`、`assets/workflows/`）**：
  - **去内部代号与拆短句**：移除 `1° / 1.1 / 2° / 封存盘 / 双池盲写` 等内部代号并将长复合句拆为职责单一的短条目（完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）；
  - **单课体量拆细与归档课号对齐**：排课与开讲前将必要铺垫计入单课范围，跨度过大时在能独立收口处拆细本课并同步蓝图与抽屉；未跟上且原课容量过大时支持就地独立收口、余下另排紧邻课次；`archiving.md` 补入导出前规范非标准课号格式；
  - **设题质量与证据判准**：明确问题卡聚焦条件扰动、似是而非误推辨析与代码输出预测，合入“只按学习者实际说出的内容判准，未说出的前提严禁代补计入已验实底座，不用客套夸赞代替判断”边界；`plotting.md` 补齐缺 `uv` 环境免中断授课降级路径；`study-feedback` 透明披露 Formspree 私密转发与公开 GitHub Issue 可见性差异。
- **清理同源 Python 脚本残留退出钩子（`assets/python/plot_helper.py`、`check_notes.py`）**：摘除两份脚本末尾无用的 `_notify_update()` `atexit` 空转代码，保持沙箱绘图与归档体检 100% 纯离线。

## [0.7.5] - 2026-12-06

### Changed
- **同步 `study` 伴学规程至 `v0.7.5`（维持 `37` 行主干与 `48` 行 `long-corpus.md` 零增行，完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）**：
  - **全场景复习对齐与续学摸底合流**：`assets/skills/study/SKILL.md` 与 `assets/workflows/long-corpus.md` 明确续课按原进度推进；复习范围或方式未明且影响本轮安排时先简短对齐，否则直接推进；续学前复习先核对待学原件前置，相关核验直接与续学摸底合流；
  - **封存盘、总图与卡点池边界**：复习按需核验，默认不改封存盘（长卷纯重温不改总图状态，进入新单元伴学时再标为“进行中”）；影响续学的学情归入本次进行中 `00`（未建则排计划时写入）；检测与旁路刷新限定“进行中 `00`”，并将“单纯遗忘”排除在 `~/.study/friction_pool.md` 入池范围之外。
- **开箱零配置说明与个人认知画像引导补齐（`README.md`）**：
  - 补充零配置即用说明、四类 `/study` 触发示例、`~/.study/profile.md` 去学科壳参考样例及利用普通对话提炼 `~/.study/friction_pool.md` 的现成提示词。

## [0.7.4] - 2026-12-05

### Added
- **右侧栏联动 DSH 宿主原生文档预览器与单测扩充**：
  - 在现代 DeepSeek Harness 宿主中点击已归档讲义卡片，优先通过 `sidebarRight.openResource('dsh-resource://file/session/...')` 拉起宿主原生右侧栏 Markdown 文档预览器完整渲染 LaTeX 公式、代码高亮与 Mermaid 图表；旧版宿主无对应资源提供方时自动平滑回退抽屉内 `CardPreview`；
  - `assets/python/` 新增捆绑同源 `submit_feedback.py`（配 `--repo crrisugi/dsh-plugin-study --source dsh-plugin-study`），与 `assets/skills/study-feedback/SKILL.md` 闭环联动。

### Changed
- **全量同步 `study` 伴学规程至 `v0.7.4` 与归档单一真源收口**：
  - `assets/skills/study/SKILL.md` 合入四项证据与安全护栏（区分讲过与答对、跳测不计已验实、先自查缺步再诊错因、单纯“不会/不确定”不入 `friction_pool.md`、排障禁放宽核查/鉴权/隔离）及点名旧课轻量温习入口，清理违背 `ADR-02` 的“单点小问题豁免”残留；
  - 裁撤 TypeScript 侧重复且规则滞后的 `validateSyncedNotes`，`study_sync_blueprint` 统一调用内置 `assets/python/check_notes.py --json`（新增 `verifyArchive` 与 `expectCards` 参数，自动从 `DSH_PLOT_TMP_DIR` 拷图入 `assets/`，消除不导出独立讲义结课时的缺卡误报）。

### Fixed
- **安全边界、蓝图解析保真、前端防竞态与多版本市场索引修复**：
  - **路径与预览安全**：补齐 `fs.realpath` 工作区软链/目录联接越界拦截（覆盖蓝图扫描、讲义/配图读取与 `study_render_plot` 落盘）；前端 SVG 预览全面改为隔离 `<img src="data:image/svg+xml;base64,..." />` 渲染，清零 `dangerouslySetInnerHTML` 宿主 DOM 注入面；
  - **蓝图状态与跨课题隔离**：修复同一 `sessionId` 切换新课题时残留旧课题 `notesDir / material / svgMap / takeaway` 的串味问题；工作区扫描键统一为 `ws:学习伴学/<课题>` / `ws:学习笔记/<课题>` 根除同名覆盖；补齐 `00_伴学脉络蓝图.md` 多行缩进学情快照与结论解析、保留 `断点拆解中` 等自定义状态词，并修复 `1.1` 排课待确认阶段将首课误标为 `推演中` 的问题；
  - **前端渲染与会话切换防竞态**：为抽屉轮询、讲义读取与配图预览增加请求序号守卫与切会话状态清空；增强回退 `CardPreview` 支持 `~~~` 波浪号围栏、有序列表与 GFM 表格，并将未转曲 Mermaid 代码块诚实标注为 `Mermaid 源码`；
  - **Format 1 市场源历史版本保留**：升级 `scripts/generate-market-entry.mjs` 基于 Git `v*` 标签重建完整历史版本 `versions[]` 列表（移除无效 `dist-tags` 字段），并在 CI / Release 工作流补齐 `fetch-depth: 0`。

## [0.7.3] - 2026-12-04

### Changed
- **全量同步 `study` 伴学规程至 `v0.7.3`（保持 `37` 行主干，完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）**：
  - **开讲前置依赖核对前移**：`assets/skills/study/SKILL.md` 将未学概念与讲义/答疑自包含约束从开局配置长段末尾前移整合至第二步「连贯讲解」开头，明确开讲前先核对本课推演与算例的前置依赖（已知不熟或排在后课的概念先用直白语言铺垫或换用已熟对象，暂略旁支只点明作用、不超前堆砌未学专词）；
  - **排障支线边界纠偏与去内部词**：排障支线明确区分「模型疏漏按原规程补齐」与「确属规程限制且用户要求调整时才在本会话调整对应教学约束」，并将 `SKILL.md` 与 `assets/workflows/archiving.md` 中的「洗稿」统一替换为「整理」；
  - **跨单元临时配图隔离**：`assets/workflows/plotting.md` 与 `assets/workflows/archiving.md` 临时图与归档相对路径示例补入 `<课题或单元短名>_` 前缀（`<课题或单元短名>_第XX课_图名.<后缀>`），防止跨单元或多课题同名覆盖串图。

### Fixed
- **`assets/skills/study-feedback/SKILL.md` 代码围栏嵌套修复**：将四要素记录单内层切片围栏改为 `~~~~markdown`，避免按外层 ```` ```markdown ```` 输出时提前闭合代码块。
- **同步升级 `assets/python/{plot_helper.py, check_notes.py}` 核心稳定性与安全加固**：
  - `plot_helper.py`：修复 NaN 断线、纯标记绘图、坐标变换与 masked 散点防撞误判；3D `note_box` 改用 `text2D`；优化美元符处理保留 ASCII `\$` 并拦截跨行未闭合公式；`save_svg` 局部强制文字转曲并通过 `finally` 关图；`wrap_image_html` 对外部 SVG 改用 `data:image/svg+xml;base64` 阻断内联脚本并转义文件名；
  - `check_notes.py`：状态机重写 `_strip_code` 修复长围栏/列表围栏/缩进代码伪引用及伪标题误报；阻止路径穿越、盘符/冒号/空字节与外指软链入库；校验真正 `<svg>` XML 根节点并兼容 UTF-8 BOM。

## [0.7.2] - 2026-12-03

### Changed
- **全量同步 `study` 伴学规程至 `v0.7.2`（保持 `37` 行主干，完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）**：
  - **摸底定准起步高度与自主轮次解绑**：`assets/skills/study/SKILL.md` 明确摸底旨在定准学习者真实起步高度（如借拉开熟悉度梯度的选项等），取消开局 `1°` 与课间下课摸底“固定单轮 / 单发一次”等回合限制（测什么、怎么问、摸几轮全交模型据材料与反馈自主判断）；
  - **递进排课与阅读面防超前黑话**：排课按摸清的起步高度组织由浅入深的课次（不必拘泥原件章节次序，缺底座先排铺垫课）并移除结论留底行数配额；原件位置归口蓝图与每课标题，非用户按原编号发问或要求对照，正文与图表不夹原件内部编号，暂略的旁支或后课只用已懂直白话点明作用、不超前堆砌未学专词；放开附带参考资料与前序章节查阅（未确认概念仍不默认已知）；
  - **交互与子规程施工微操松绑**：放宽提问工具至独立设题与短选路确认（输出讲义或计划同轮仍禁调），去掉 `[下课摸底]` 硬编码标签，强化拆透后改为“默认不强加追测”并闭环转回顺畅分支，补齐长卷跨单元暂停后的总图续接入口；精简 `assets/workflows/long-corpus.md` 目录 `免读正文` 硬锁、切分琐碎常识与跨单元回查窄锁；精简 `assets/workflows/plotting.md` 框图 `横排` 与连修 `2` 次死配额；`assets/workflows/archiving.md` 裁撤文末固定双行引用框骨架模板（收敛至 `12` 行）。

### Fixed
- **`plot_helper.py` 数学公式美元符误判修复**：同步升级 `assets/python/{plot_helper.py, check_notes.py}`，修复 `_LITERAL_DOLLAR_TOKEN_RE` 将 `$I_0/...$` 等大写带下标合法物理公式误判为环境变量替换为 `＄I_0` 引发报错或静默污染的 Bug（偶数成对且无跨中文/换行公式直接放行，收紧环境变量至少双大写字母起，并拦截单侧未闭合 `$`），同时兼容蓝图 `待讲 / 未讲` 等未开始状态词。

## [0.7.1] - 2026-12-02

### Changed
- **同步 `study` 伴学规程至 `v0.7.1`（保持 `37` 行主干，完整保留三项 DSH 受控工具与右侧抽屉联动）**：
  - **讲义与答疑免翻原件自包含**：`assets/skills/study/SKILL.md` 明确讲义与答疑全程脱离原件独立可读（推导与边界用到的原件及前序算式、符号定义、关键代码当场写全，原件节号/式号仅作溯源附注，暂略旁支或后课只点明定性作用），并在第二步补齐引原件图示调 `study_read_workflow`（`plotting.md`）入口。
  - **提问控件题面自足与正向入口收敛**：删去易因工具轮前导文本缺省而悬空的“同轮上方正文渲染再指代”旧规，确立仅在发起 `1° / 2°` 设题时优先调用宿主提问工具（输出讲义或计划同轮绝不调用），控件题面用自然语言及常规可读字符把条件说清、禁悬空指代控件外正文或原件编号（确需展示多行算式或代码时免调控件，改在正文列选项），课末路标与检测分支统一为介质中立表述。
  - **冷归档职责去重**：`assets/workflows/archiving.md` 收束为 `单篇自足与文末收口`（消除与主干重复表述，聚焦拆成单课文件时补齐跨课与摸底略步起点），并同步首段中途主动导出触发说明。

## [0.7.0] - 2026-12-01

### Changed
- **全量同步 `study` 伴学规程至 `v0.7.0`（主干精简至 `37` 行，完整保留三项 DSH 受控工具与右侧抽屉联动）**：
  - **冷热阶段物理隔离与表达松绑**：日常授课仅常驻 `SKILL.md`、开局静默只读一次 `~/.study/profile.md` 并维护当前课题 `00_伴学脉络蓝图.md`；按会话真实时间轴顺排条文，清退全部修辞/语态黑白名单与 Markdown 排版硬锁；`archiving` 退居全部结课用户确认导出独立讲义时才按需加载。
  - **三步教学主循环与两轮交互解耦**：首轮独立发 `1°` 前置摸底题，次轮写入三节式 `00_伴学脉络蓝图.md` 并同步右侧抽屉、仅向用户展示计划确认后再开讲首课；单课讲解轮零弹窗微件，课末回复 `1` 合并弹本课 `2°` 问题卡与下课新底座摸底，回复 `2` 跳过检测；未跟上时综合四源线索回退断点强化（强化后免追测）。
  - **统一 `by the way` 旁路双分流与双池盲写**：课中或课末提问自动触发旁路并原位接回停顿点——`盲区追问` 刷新蓝图与抽屉并将典型表征误判只写不读追加至 `~/.study/friction_pool.md`；`提示词排障` 如实自查规程、当场在本会话解禁补齐并只写不读追加至 `~/.study/feedback_pool.md`。
  - **右侧抽屉、`BlueprintStore` 与 Python 底座双制式兼容**：`src/blueprint-store.ts` 与 `assets/python/check_notes.py` 新增对 `第 01 课` / `第 01_0.1 课` 四列表蓝图、三栏学情快照及 `第01课_[概念名称].md` 讲义归档文件的原生解析（100% 向下兼容历史 `卡 01` / `卡01_` 归档目录）；`src/client/tab.tsx` 快捷按钮对齐课末 `1 / 2` 交互。

### Removed
- **裁撤 `/study 画像` 子命令与 `'profile'` 工作流**：从 `WORKFLOW_TOPICS`、`study_read_workflow`、`assets/workflows/` 与抽屉顶栏移除低频解耦的 `profile` 路由。

## [0.6.0] - 2026-12-01

### Added
- **个人认知画像与卡点池工作流接入（`assets/workflows/profile.md`）**：
  - `WORKFLOW_TOPICS` 与 `study_read_workflow` 新增 `'profile'` 路由，支持在用户主目录 `~/.study/` 下纯本地维护常驻热只读个人画像 `profile.md` 与冷追加卡点池 `friction_pool.md`（支持伴学中途口头要求、旁路显式调用或收尾确认入池，并通过 `/study 画像` 去学科专词凝练画像，全程绝不外发）。
- **右侧栏「伴学脉络」抽屉摸底学情与单卡收获透视**：
  - `BlueprintStore` 与 `study_sync_blueprint` 新增 `probedSummary`（摸底学情与待补盲区）及每卡 `takeaway`（一行推进收获）同步与磁盘自动解析；抽屉细分 `已学完`（仅记蓝图未写单卡）与 `已归档`（已生成单卡 `.md` 可预览）状态徽章，提供快捷复制「继续 / 先停下收尾 / `/study 画像`」入口及 `CardPreview` 的 `Mermaid` 图表头展示。

### Changed
- **全量同步 `study` 伴学规程至 `v0.6.0`（主干收敛至 `51` 行）**：
  - 撤除开局三档深度选单与独立靶向直答双轨，`study_sync_blueprint` 将 `depthMode` 改为可选兼容并移除旧底座算例入参；
  - 落地“开局主线底座摸底并落盘 `00_伴学脉络蓝图.md` + 跨卡新条件承接核验 + 推进中途仅记一行收获、收尾按需逐张分步原稿归档”新四步循环；
  - 图示路由单轨化：无公式纯文字流程、时序与依赖图直接内联原生 `Mermaid` 代码块，科学配图与含公式框图统一走 `study_render_plot(plotCode)`（升级 `plot_helper.py` 支持字面量 `$` 自动转义与连线穿框检测，移除已淘汰的 `rawSvg` 分支与 `check_svg.py`）；
  - `assets/skills/study-feedback/SKILL.md` 与 GitHub Issue 模板移除已废除的 `<模式·深度>` 字段，补齐个体卡点归本地卡点池边界提示与 `profile` 加载状态记录。

## [0.5.2] - 2026-11-30

### Changed
- **全量同步 `study` 伴学规程至 `v0.5.2`（完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint`、`probeStatus/probeReason` 与右侧栏抽屉联动）**：
  - **探针职责切分、未开讲轮停笔与搭桥保护加固**：明确打破前序前提或拆改中间步时，仅对未确认的原适用条件或原步骤按需发探针（同步对齐 `assets/workflows/long-corpus.md`）；上位封死拿本卡待推的新结论、新变化或复合长式提前设问；明确探针答对仅省去上游基础补讲、不省去本卡新旧条件破立对比；明确排初拟路线与发探针时只判结构依赖与未验基础、不在开讲前预先细推待讲算式；移除 `已测子卡` 免测歧义，补齐探针后按叠加总负荷前插先修短卡并同步抽屉，并将搭桥拆细保护扩展为“新补的基础首次用于原件符号或代码推演时仍拆细中间步”。
  - **归位正文原位直觉反差与机制图景、紧凑记号降维与收尾分工**：要求关键结果推出后点明物理、几何或运行机制，旧前提失效或结果与常见直觉相反时紧贴原位写清易误判点与成因；收紧框外 `得失权衡 / 易混边界` 仅用于不便中途打断主干的方案取舍、临界退化特例或外延边界，并将第 2 条语感标尺升级为“亢奋口语转平实破立”；补齐生疏紧凑记号首次展开显式分量再收回、支线推导保留写出时补齐关键中间步，以及中途拆 `k.1` 停顿同步抽屉确认后再另起 `k.2`。
  - **零追问卡直存、绘图算值自检与跨文件接缝收口**：`assets/workflows/archiving.md` 明确无中途追问或换路时直接剥除首尾互动语并替换配图相对路径落盘、不重新改写已讲顺正文句式，并对齐蓝图主线 `- **卡 XX**：` 前缀；`assets/workflows/plotting.md` 补齐 `plotCode` 原式算值与关键正负/正交手性/极值 `assert` 自检；`assets/workflows/long-corpus.md` 收口纯会话总图按需写入、开启后续单元状态标为“进行中”及标“核心”细推单节的前序前提继承；`assets/skills/study-feedback/SKILL.md` 优化为先探测 `gh` 再同轮出单选路。

## [0.5.1] - 2026-11-29

### Changed
- **去过度规定性约束二次清查与全套规程同步至 `v0.5.1`（完整保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）**：
  - **清理局部学科套路、单题补丁与选数黑名单**：从 `assets/skills/study/SKILL.md` 删除 `0/1/全等/等权` 巧合值选数禁令，整行裁撤光学离散网格窗宽绑定与多限制等号归属四步补丁；松绑卡内顺手补讲时点、通用缩写全展开、新概念“先特征后名称”顺序锁、简写算符无条件补齐下标及每步变形前固定报幕，仅保留生疏符号/缩写/概念首出交底、易混哑元/方向约定对齐及“补齐关键中间步、不凭口诀直接跳结论”通用底线。
  - **校准三档深度、探针参考隔离与拆卡边界**：明确 `直觉速通` 面向概览综述与脉络速扫，将“算通主干算式或代码以立住核心直觉与适用边界”归位给 `标准推演` 并卸除整行反引号伪装；撤除主观词“高门槛”，明确附带参考资料与上游章节只读对齐符号约定、未经伴学或探针确认的概念与结论不预设为已知；明确不按原题号或小节号硬绑单卡，多步独立求解任务在中间结果处拆为 `01.1 / 01.2` 子卡并同步刷新抽屉；放开 `##` 小标题动宾词性限制、单卡 `## 出发点：` 首节定式、模板句数配额及紧邻配图引出语字面误伤，并闭合长卷纯会话伴读、控件代码指代与直答配图入库 3 处字面小接缝（`SKILL.md` 收敛为 `80` 行）。
- **绘图规程与脚本去审美数量门禁**：
  - 删除 `assets/python/plot_helper.py` 与 `assets/workflows/plotting.md` 中过期的 `不用 \mathcal` 提示，删除 `plotting.md` 平移自旧表征子文件的跨学科教科书画法枚举，并为需合并多图补标关键分区与对比关系的原图留出 `.svg` 重画弹性；
  - 从 `plot_helper.py` 与 `check_svg.py` 彻底移除 HSV 色相聚类与 `> 4` 种主色告警/拦截逻辑，严守几何碰撞、越界、`viewBox`、浅底与裸 LaTeX/Unicode 硬伤边界。
- **资产门禁脚本减负**：从 `scripts/lint-assets.mjs` 移除感叹号裸扫、`> 15` 字圆括号正则与 `workflows/*.md` `20` 行最低下限，保留上限、双向路由对齐、市场规范与隐私路径零残留检查。

## [0.5.0] - 2026-11-28

### Changed
- **全目录去过度规定性约束与 `16 → 4` 提示词架构收敛（保留 `study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）**：
  - 彻底裁撤 `assets/references/*.md`（10 份四槽表征子文件）、`assets/workflows/{probing,teaching-style}.md` 及 `study_read_reference` 工具，剥离本科标准运算法则与钦定死数字；将跨学科通用推演防坑原则、单轮定性探针与现代书面讲义语感内聚至 `assets/skills/study/SKILL.md`（由 `127` 行精简至 `79` 行），高信噪比对口科学图型选型归位至 `assets/workflows/plotting.md`（`WORKFLOW_TOPICS` 收口为 `long-corpus / plotting / archiving` 三项），靶向直答与纯文字伴学实现零额外文件读取。
  - **推演去量化配额与正向独立可读引用**：清退字数/行数/个数配额、“跨表征过桥三拍”与单层 `\underbrace` 强制优先；回调原件式号字面封杀为正向“独立可读引用”原则，同步移除 `src/blueprint-store.ts`、`check_svg.py`、`plot_helper.py`、`check_notes.py` 的原件式号正则拦截与全角感叹号告警。
  - **单轮轻量探针、一站式开局与抽屉快捷按钮对齐**：压平多轮级联摸底为进卡按需 `0~1` 轮（`1~3` 题）定性微探针与跨层大断层安全阀；单篇开局合并为首轮一站式对齐；取消顶部蓝图刷屏复读与卡末三选一固定暗号，确认继续默认归档推进，右侧栏抽屉（`src/client/tab.tsx`）快捷复制按钮同步对齐为「继续 / 先落盘 / 跳过存盘，继续」。
  - **绘图与校验脚本升级**：内置 `plot_helper.py` 与 `check_svg.py` 单图主色上限放宽至 `4` 色（对齐 `COLORS` 四主色循环）并修复已转曲 `\mathcal` 花体路径 ID 误判，`check_notes.py` 移除 `--recap` 与旧版先修/总卡兼容包袱；`assets/skills/study-feedback/SKILL.md` 升级为纯客观四要素高保真现场记录仪。

## [0.4.1] - 2026-11-27

### Changed
- 同步内置 `assets/python/{plot_helper.py, check_notes.py}` 至 `v0.4.1`（对齐纯路径安全导入更新检查钩子）。
- 将 `vitest.config.ts` 全局 `testTimeout` 提升至 `15000ms`，消除 `windows-latest` CI Runner 上连续拉起 Python `check_svg.py` 子进程的冷启动超时抖动。

## [0.4.0] - 2026-11-27

### Changed
- 全量对齐 `study` 伴学规程至 `v0.4.0`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint`、`[前置核对]`、`probeStatus/probeReason` 与右侧抽屉联动）：
  - **执行时序顺排与直答存盘出口**：将全局交互提问边界上提至总纲（讲义末禁弹、单题宿主分步逐题发问）；为`靶向直答`补齐 `study_read_workflow("teaching-style")` 与 `plotting.md` 入口并明确临时存盘存为独立单篇 `[概念名称].md`（不编卡号、不建蓝图）；顺排主干第一/三/四步与 `probing`、`long-corpus`、`plotting` 内部条目并移入《卡壳换路拆解》至讲后末节。
  - **正向双阶递进摸底与承重分流**：撤除把待拼合复合式端上题干考心算与“跨新表征一律补测插先修”死规则，改按“承重机制 vs 过桥闭式件”二分免测与先修；同主干拆为一题一弯原子单步（超 `4` 题分批问清），首次嵌套拼合时对已熟单步追 `1~2` 道给清前步结果的组合接口预热；显式界定轻档/重档对应关系，摸底收齐遇重负荷开讲前拆 `k.1 / k.2`（`k.2` 免重测），子卡半途再拆顺移后续同层子卡号；大断层移除宏观导读伪分支，补齐无蓝图先修存盘与纯会话免写盘衔接。
  - **跨表征过桥三拍与共性回主干**：同一算式深度交织不强拆，跨表征切换或交接走“点破新约束与失真 → 同一对象记号对译 → 同量纲直观原尺度立判据”过桥三拍；主干回收算子哑元/外参切分、直观原尺度比严宽与避巧合选数共性，`assets/references/numerical-precision.md` 新增《采样步长与窗宽》边界，`assets/references/transform-phasor.md` 新增宽窄缩放反比双色成对包络对照图并精简重复。
  - **构型先行、树状路标与原位分块**：空间构型/演化长链推导进入长算式前先立定性画面；消除 `assets/workflows/archiving.md` 单线尾接硬编码，开篇与蓝图主线点明上游母式及分支演进性质（多支线按需配树状框图），合并消解平行路径锚定与 `4` 条防生词碎规则并明确正文已讲透的摸底易混点不再末尾复读；核心母式与闭式解首次定型支持正文 `$$` 内单层 `\underbrace` 原位标角色；清理《边界临界分段》单题函数名外壳。
  - **反馈诊断去处方锚定**：`assets/skills/study-feedback/SKILL.md` 反转 `期望机制` 为描述学习体验视角（保留 `crrisugi/dsh-plugin-study` 提交目标）。

## [0.3.0] - 2026-11-27

### Added
- 新增按需专项规程 `assets/workflows/probing.md`（保留 `study_read_workflow` 与右侧抽屉同步适配），并在 `src/contract.ts`（`WORKFLOW_TOPICS`）、`src/tools.ts`（`study_read_workflow` 描述与枚举）及 `tests/plugin.test.ts` 中正式注册与单测覆盖。

### Changed
- 全量对齐 `study` 伴学规程至 `v0.3.0`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint`、`[前置核对]`、`probeStatus/probeReason` 与右侧抽屉联动）：
  - 主干第二步摸底细则下沉至 `assets/workflows/probing.md`，主干仅留硬触发门禁与回查入口；第三步第 2 节原地整编为 `4` 个时序小组并拆短超长行。
  - 扩准 `长式分块圈引` 至嵌套/连乘与跨卡首次拼合复合长式（出场交代来源并分块）；`引用直写算式` 新增并列相似长式或平行路径写全后紧跟 `1~2` 句纯文字结构锚定（不画开头表、不剧透优劣），收准不插“无关的”跨节旁支对比并防止文末结论对照复读开头结构辨认。
  - 彻底废止 `k-A / k-B` 分步强合并轨，厚卡、超 `4` 底座与讲卡中途过载统一拆为 `k.1 / k.2` 独立子卡并同步刷新蓝图与抽屉；`assets/workflows/archiving.md` 移除 `k-A / k-B` 合并条款并明确保留正文结构锚定。
  - 同步合入题干/正文未学操作词白话界定、跨越新表征形态选“从零搭桥”补测与先修分流收紧，以及 `正卡前置起手` 困局说明，并更新 `README.md` 与 `package.json`。

## [0.2.10] - 2026-11-27

### Changed
- 全量对齐 `study` 伴学规程至 `v0.2.10`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧栏抽屉联动）：
  - 细化绘图分工与规程标题：`assets/workflows/plotting.md` 按公式复杂度划界，含分式、导数、积分、求和、矩阵元、转置或多重上下标的结构流向框图改走 `study_render_plot`（`plotCode` / `plot_helper.py`），纯文字/代码短词与简单符号流程状态图继续走 `rawSvg` + `check_svg.py`，并将二三节标题改为按工具命名；同步移除 `5` 份 `assets/references/*.md`（`tensor-array`、`conservation-network`、`probability-stochastic`、`proof-logic`、`discrete-state`）中框图描述的“手写 `<svg>`”限定。
  - 升级内置 `assets/python/plot_helper.py`：新增 `new_diagram`、`draw_box`（自适应或固定分格）、`flow_arrow`（自动贴边并带白底短标），导出前拦截 `$...$` 内 `\begin{...}` 与中文及原件式号/章节索引，并补全矩形框（`ax.patches` 与文字 `bbox`）主色聚类（`<= 3` 色）与固定框撑破体检。
  - 更新 `src/tools.ts` 中 `study_render_plot` 工具描述与 `[plot_helper 自检提示]` 解析逻辑（修复整行含前缀被过滤的告警丢失问题），并同步更新 `README.md`。

## [0.2.9] - 2026-11-25

### Changed
- 全量对齐 `study` 伴学规程至 `v0.2.9`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧抽屉联动）：
  - 符号保原与前置补讲规范：明确非同式写不开时不擅自改添下标、英文缩写上下标与多字母缩略记号首次出场须写全英文原词与中文含义；厘清原书略过前置的“直接引用”与“拆开补讲”分界并支持联网核实；正卡成段补讲前置须用 `前置铺垫：…` 隔开且补完切回目标正卡免重测、补讲均讲到接通正卡即收手；同步对齐 `assets/workflows/{archiving,long-corpus}.md` 的先修切面免测边界及速通节选“从零搭桥”单发调档题。
  - 倒数域原域尺度先行与前提校准：`assets/references/transform-phasor.md` 第 2 节拆清“原域尺度先行（倒数域变量与原域尺度联立约束时先回同量纲原域立画面并按需举原域小例，再取倒数翻回）”与“单向切域核对（限定于解微分或卷积方程）”，并在主干对照表轻提；顺带为 `assets/references/discrete-state.md` 补齐“讲解算法优化且存在可对照的朴素解法”前提。
  - 多步搭桥逐段落地与边界临界分段：`assets/skills/study/SKILL.md` 第二步将“兑现符号与选答”与“逐段兑现搭桥”拆短单列，要求“从零搭桥”含多步链条时须用易心算小例逐段搭通至临界分界与分支跳转；第三步放宽同算例调临界参数对比限制，并新增全理工通用的“边界临界分段”（并列边界来源与约束范围 $\to$ 判明主导限制与受截断物理量/定义域并按需配易心算对照 $\to$ 按主导边界分段、明确临界等号归属并如实命名分段）。
  - 全套规程与插件文案专业化措辞统一清理：清除 `assets/skills/study/SKILL.md`、4 份 `assets/workflows/*.md`、10 份 `assets/references/*.md` 与 `src/tools.ts` / `README.md` 中的口语俗词与比喻表达，统一对齐 `teaching-style.md` 的清朗现代书面语风格。
  - 实测边界收口：`assets/skills/study/SKILL.md` 收紧外部定理/略证规律免摸底边界（仅借结论过渡时免摸底，凡须凭其联立推导、分析机制或划临界分段者仍按独立底座测含义、趋势与约束而不追溯证明）；强化“边界临界分段”对定义域越界与无量纲比值分界伪装的识别，要求分段前先并列写出各独立边界并代入临界取等点核对定性结论定等号归属；`assets/references/transform-phasor.md` 扩展覆盖衰减率/时间常数并要求各方统一换算原域完成比较后再整体转回变换域，杜绝单方中途折返消元。

## [0.2.8] - 2026-11-25

### Changed
- 全量对齐 `study` 伴学规程至 `v0.2.8`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧抽屉联动）：第二轮发首卡摸底题前先在正文开头亮出初拟分卡路线并注明摸底后定稿，收齐摸底后再写入 `00_伴学脉络蓝图.md` 与刷新抽屉。
- 废止单篇合存 `01_全篇脉络总卡.md` 并删除 `assets/workflows/long-corpus.md` 重复条目：单篇与长卷全面统一为逐卡按需落盘（`直觉速通` 存轻量短卡、`标准推演 / 深度精读` 存完整讲义卡），兼容混搭核心卡临时升档。
- 统一各档整卡末尾选择权与配图延迟入库：写目录模式下非末卡提供“落盘 / 落盘并继续 / 继续（跳过本卡存盘）”、末卡提供“落盘 / 继续（跳过存盘结课）”；`assets/workflows/plotting.md`、`archiving.md` 与 `study_render_plot` 明确讲卡阶段配图先存临时目录，确认落盘该卡后再写入工作区 `assets/`。
- 右侧抽屉与盘面校验同步升级：取消 `src/client/tab.tsx` 快捷复制按钮对 `直觉速通` 的限制，改为所有档位 `active` 卡均提供「落盘并继续 / 落盘 / 继续」快捷复制；`src/blueprint-store.ts` 与 `assets/python/check_notes.py` 支持解析蓝图 `## 三、已学主线与阶段收获` 的 `（未落盘）` 标记以标记 `done` 且免报缺文件告警，并在 `tests/plugin.test.ts` 补齐单测。

## [0.2.7] - 2026-11-23

### Changed
- 全量对齐 `study` 伴学规程至 `v0.2.7`（完整保留 `study_read_reference`、`study_read_workflow`、`study_render_plot`、`study_sync_blueprint` 与右侧抽屉联动）：将主干“引用直写算式”拆为精简版 `不夹原件编号` 与 `引用直写算式` 两短项，要求跨卡、隔小节、对比或代入前先完整复写当前用到的原式，且同一统称下包含总式或多条子式时引用其中某一条须写明具体子式名或作用、不拿统称笼统代指。
- 蓝图主线账本与顶部回放白话松绑：取消 `assets/workflows/archiving.md` 的 `25~45` 字硬限与主干“更早步骤并成半句”要求，改为 `1` 条 `1~2` 句通顺动作白话（先修铺垫卡 `1` 句短话挂在正卡前），超过 `5` 条时将更早正卡与已用完先修卡合并为 `1` 条完整白话句、最近 `3~4` 张正卡原样列出。
- 明确交互提问工具仅限开讲前短提示与总图确认环节；长讲义与半步停顿末尾一律禁弹交互控件，同时取消 `k-A` 半步预测与整卡末尾轻自核单选，改以一句平实短话收尾确认（配合右侧栏抽屉快捷复制“落盘/继续”）。
- 全套内置资产与工具文案去重统一：精简 `assets/skills/study/SKILL.md`、`assets/workflows/archiving.md`、`assets/workflows/plotting.md`、`assets/workflows/long-corpus.md`、`assets/python/plot_helper.py` 顶部注释及 `6` 份 `assets/references/*.md` 的跨文件复读、长清单与重复提醒，并将 `src/tools.ts` 中 `study_render_plot` 的 `rawSvg` 描述统一为柔和浅底圆角 `<svg>`。
- 同步讲义分层拆块与缩进公式防呆：`assets/workflows/teaching-style.md` 将多步拆块升级为按体量分层（轻量单层编号、重载改用 `###` 三级小标题，禁止嵌套子列表夹写 `$$` 或 4 空格缩进续行）；`assets/python/check_notes.py` 与 `src/blueprint-store.ts`（`validateSyncedNotes`）同步新增 CommonMark 缩进代码块含公式拦截并在 `tests/plugin.test.ts` 补齐单测。
- 收口公开版 `study-feedback` 与资产门禁：`assets/skills/study-feedback/SKILL.md` 聚焦纯脱敏诊断与邮件 / GitHub Issue 外发（移除本地账本追记分支与描述中的复盘字样），清理 `.gitignore` 中的 `**/local_config.json` 规则，并泛化 `scripts/lint-assets.mjs` 的跨平台路径隐私检测。

## [0.2.6] - 2026-11-23

### Added
- 新增独立按需读取的伴学讲义语言风格卡 `assets/workflows/teaching-style.md`，并将其纳入 `WORKFLOW_TOPICS` 与 `study_read_workflow`（`4` 份专项规程：确立清朗现代书面讲义腔、零“我们”轻路标与平实现代动作动词、路线式 `##` 小标题与 `1. **短动作标题**：` 多步拆块、真拐点停半拍说透画面、`---` 分割线接 `核心结论/成立前提` 同框、框外零复读 `得失权衡/易混边界` 及 4 组通用正反标尺）。
- 在蓝图模板设立动态 `## 三、已学主线与阶段收获` 账本，同步更新内置 `assets/python/check_notes.py` 支持 `--recap` 主线回看与引用框核心结论兜底解析。
- `src/client/card-preview.tsx` 与 `src/client/styles.ts` 补齐水平分割线 `---` 与 `>` 引用块主题自适应渲染，完美呈现新定稿的结论与前提框。

### Changed
- 全量对齐 `study` 伴学规程至 `v0.2.6`：协同为 `assets/skills/study/SKILL.md` 语感段瘦身并挂接 `study_read_workflow("teaching-style")`；`assets/workflows/archiving.md` 同步升级为路线式小标题、`1. **动作**：` 拆块与分割线结论框骨架；`assets/workflows/plotting.md` 改为趋势图按需打印特征点小表；`10` 份 `assets/references/*.md` 明确定位为按需工具书（无需算例时跳过第 1 节）。
- 算例改按需克制与心算底线：划清必须举小例与禁推完硬代数字验算边界，保留“拆结构简化”；废止蓝图全篇底座算例并更新 `study_sync_blueprint` 兼容描述与侧栏空态文案；明确免摸底开篇一句短话依据、先亮山顶并简对称重复，以及 `k-A` 关键转折预测与卡末易混自核的按需零打字单选（答对自动落盘）。

## [0.2.5] - 2026-11-22

### Added
- 新增按需专项流程读取工具 `study_read_workflow` 与 3 份内置流程细则 `assets/workflows/long-corpus.md`（百页长卷总图与跨单元推进）、`assets/workflows/plotting.md`（原件清晰图示搬运与双类绘图施工）与 `assets/workflows/archiving.md`（自然讲义落盘与骨架示例）。
- 内置纯标准库体检脚本 `assets/python/check_svg.py` 与 `assets/python/check_notes.py`，并在 `study_render_plot` 的手写 SVG 分支自动触发快检返回布局穿字、越界、浅底、主色系与原件式号/章节索引提醒；在 `plotCode` 分支透传脚本 `stdout`（特征点小表）与 `plot_helper` 自检提示。

### Changed
- 全量同步 `study` 伴学主干规程至对齐 `study-skill v0.2.5`：包含独立单轮新符号快筛、4 题摸底扩宽、补钻下位断点硬触发、先修卡统一编号 `目标卡号_0.1 / _0.2`、并列概览与多独立机制拆子卡 `01.1 / 01.2`、讲解与落盘笔记独立可读定位（清零正文/小标题/核心结论/配图原件式号与章节/附录索引，跨卡隔段直写算式）、原件已有清晰图示由直接指认升级为复制/截取/重画搬进对话与 `assets/`，以及废止五块黑括号列表模板、改为沿用对话自然 `##` 小标题讲义落盘与摸底成果无痕融入。
- 升级 `assets/python/plot_helper.py` 至矢量文字转曲（`svg.fonttype="path"`）、自动空角说明框 `note_box`、16 向防压线 `label_point`、图例防撞与纯文字碰撞自检；同步在 `study-feedback` 补入零打字多候选卡顿先确认护栏。
- 升级 `src/blueprint-store.ts` 与 `src/client/card-preview.tsx`：精准识别 `卡 02_0.1`、`卡 03.1_0.1`、`卡 01.1` 等新编号并防正卡 `0.x` 标题误判；兼容 `./学习伴学/` 与 `./学习笔记/` 双目录扫描；放行并内联预览搬运入 `assets/` 的 `.png / .jpg / .jpeg / .webp` 位图原图；在 `validateSyncedNotes` 补入跳过卡头与代码块的正文漏网原件索引、全角感叹号与染色代码自检提醒。
- 升级 `scripts/lint-assets.mjs` 与 `tests/plugin.test.ts`：纳入 `assets/workflows/*.md` 双向路由对齐、行数与文风门禁，并补全 `study_read_workflow`、先修编号、多格式原图与索引告警单测。

## [0.2.0] - 2026-11-20

### Added
- 新增 GitHub Pages Format 1 市场索引自动发布与 Release 工作流（`.github/workflows/release-market.yml`），使通过 Discover 市场源安装的用户可按 DSH 原生 `update: 'git'` 机制感知升级。
- 新增非阻塞后端更新检查器 `src/update-checker.ts`（`24h` 成功缓存 / `6h` 失败负缓存、GitHub Releases 302 Location 探测 + npm `dist-tags` 回退、支持 `DSH_STUDY_NO_UPDATE_CHECK` / `NO_UPDATE_NOTIFIER` / `CI` 退出），并通过 `/overview` 透传 `update` 状态。
- 在 Web 右侧栏「伴学脉络」抽屉顶部新增轻量深浅色自适应更新提示横幅，支持一键查看 Release 说明与 7 天免打扰（零 LLM Token、零中断弹窗）。

## [0.1.0] - 2026-11-18

### Added
- 初始发布 `dsh-plugin-study`：`study` / `study-feedback` 双技能、受控工具（`study_read_reference`、`study_render_plot`、`study_sync_blueprint`）、右侧栏抽屉与 Format 1 市场索引脚本。
