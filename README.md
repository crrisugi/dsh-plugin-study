# dsh-plugin-study

面向 **DeepSeek Harness (`@deepseek-ai/dsh`)** 的理工及专业技术通用伴学插件。将“独立底座摸底与排课确认 + 正文/问题卡两轮解耦与 `by the way` 双通道旁路 + 受控 Matplotlib/Mermaid 配图 + 右侧栏伴学脉络抽屉”打包为开箱即用的 Cordis 插件。

## 核心能力

1. **显式零污染双技能（`study` + `study-feedback`）与冷热隔离双池闭环**：
   - 日常编程与常规问答完全隐身（`modelInvocable: false`），仅当用户输入 `/study` 或 `/study-feedback` 时触发；
   - 多步课题按三步主循环推进：开局前置摸底按需探清真实起步高度，结合摸底结果与 `~/.study/profile.md` 围绕可独立收口的问题组织由浅入深的课次写入 `00_伴学脉络蓝图.md`、同步右侧抽屉并待用户确认计划后再开讲首课 $\rightarrow$ 单课自包含推演（讲义免翻原件自包含且不超前堆砌未学专词，跨度过大时自动拆细本课，正文轮零提问微件；纯文字流程内联 `Mermaid`，科学配图与原图展示走 `plot_helper.py` / `plotting.md`，缺 `uv` 时自动降级免中断；课末回 `1` 进入本课高区分度问题卡并按需附带下课摸底，回 `2` 跳过检测）$\rightarrow$ 只按学习者实际表达判准（严禁脑补未说出的前提计入已验实底座），顺畅则留底推进，未跟上则先自查漏讲再拆透断点（默认不强加追测），全部结课或中途按需分步导出独立讲义 `第01课_[概念名称].md`；
   - **旁路追问（`by the way`）与本地隐私隔离**：课中或课末提问自动触发旁路——属知识盲区则答疑刷新蓝图快照，并在排除教学侧漏讲后将具体理解混淆只写不读追加至 `~/.study/friction_pool.md`；属质疑讲解或流程受限则据实核对规程当场在本会话纠偏，需留存范式失真记录单时显式调用 `/study-feedback`，所有本地学情文件绝不外发。
2. **三项受控工具接管真按需外挂、隔离目录绘图与抽屉同步**：
   - `study_read_workflow`：按需加载 `long-corpus`（长卷伴学总图）、`plotting`（科学绘图与原图展示）与 `archiving`（结课独立讲义分步整理归档）三份外挂规程；
   - `study_render_plot`：在系统临时目录调用内置 `plot_helper.py`（经 `uv run`，支持曲线/热力图/几何矢量、含数学公式框图、文字转曲与穿框/碰撞体检），导出精简 `.svg` 返回标准 Markdown `![图注](路径)` 原位渲染，并在对话流提供零双图刷屏的紧凑工具状态条与一键灯箱放大；
   - `study_sync_blueprint`：实时同步会话蓝图、学情快照与各课关键结论（支持 `第 01 课`、`第 01_0.1 课` 先修课、`第 01.1 课` 子课及历史 `卡 01` 兼容解析），通过工具完成事件实时驱动右侧栏刷新，并在导出讲义时调用内置单一真源 `check_notes.py` 完成临时配图自动入库、部分核心课导出核验（`expectCards`）与排版硬伤自检。
3. **Web UI 右侧栏「伴学脉络」抽屉（`./client`）**：
   - 实时同步当前会话蓝图（事件驱动即时刷新 + 低频轮询兜底，支持自定义工作区相对笔记目录 `notesDir` 与跨课题会话隔离）并自动扫描 `./学习伴学/*/00_伴学脉络蓝图.md` 与 `./学习笔记/*/00_伴学脉络蓝图.md`；支持在推演中课次卡片上一键向当前会话直发 `1`（弹问题卡）或 `2`（进下一课）（旧版宿主自动回退剪贴板复制）；
   - 清晰区分 `已学完`（已在蓝图记录结论）与 `已归档`（已导出独立讲义 `.md` 可预览），点击已归档讲义优先拉起 DSH 原生右侧栏文档预览器渲染完整公式/图表（旧版宿主自动回退抽屉内分段阅读），矢量 `.svg` 采用隔离 `<img>` 数据源安全预览并支持点击全屏灯箱放大查看；在 TUI / Headless 模式下自动优雅降级。
4. **轻量更新感知（零 LLM Token、不打断伴学）**：
   - 插件后端在初始化后异步检查新版（`24` 小时成功缓存 / `6` 小时失败负缓存，经 GitHub Releases 重定向头探测并回退 npm `dist-tags`），绝不阻塞宿主启动；
   - 发现严格新版时，仅在右侧栏抽屉顶部展示一行主题自适应提示横幅（附 Release 说明链接与“7 天内不提醒”按钮），不自动覆盖本地安装；可设环境变量 `DSH_STUDY_NO_UPDATE_CHECK=1` 或 `NO_UPDATE_NOTIFIER=1` 禁用（`CI` 环境默认关闭）。

## 环境要求

- DeepSeek Harness（`@deepseek-ai/dsh`）Web / Desktop / TUI 运行时；
- Node.js `>= 20.12.0`；
- 可选：[uv](https://docs.astral.sh/uv/)（用于按需隔离运行 `plot_helper.py` 科学绘图环境；未安装时核心伴学与右侧抽屉正常可用，配图自动降级为原图引用、`Mermaid` 或数值小表）。

## 安装与升级

### 方式一：通过 DSH Discover 市场源安装（支持原生 Git commit 更新感知）

在 DeepSeek Harness Web UI 插件市场的自定义索引（Discover）中添加以下 Format 1 市场源 URL 并安装 `dsh-plugin-study`：

```text
https://crrisugi.github.io/dsh-plugin-study/index.json
```

后续新版本发布时，DSH 插件管理页会原生标出 **Update available** 并支持界面内升级。

### 方式二：通过 npm 包安装（支持原生 Registry 刷新与回滚升级）

```bash
dsh plugin --profile web add dsh-plugin-study
```

通过 npm 安装后，可在 DSH 插件管理页点击 **Refresh** 与 **Update** 原生升级。

### 方式三：本地源码开发安装（仅限开发调试）

```bash
git clone https://github.com/crrisugi/dsh-plugin-study.git
cd dsh-plugin-study
pnpm install && pnpm run build
dsh plugin --profile web add ./
```

> 本地 `./` 路径安装的插件在 DSH 中标记为 `not-updatable`，仅适合源码调试；升级需在克隆仓库执行 `git pull --ff-only && pnpm run build`。

启动 `dsh web` 后（**开箱零配置即用**，伴学蓝图与 `~/.study/` 下的学情冷池均由插件与 Agent 自动生成维护，无需预先手建任何文件）：
- **启动、续学与重温（`/study`）**：
  ```text
  /study 帮我把这页论文推导（或截图）从头顺透：./paper_sec3.pdf
  /study 我想系统学习这本教材目录，先建立全局总图：./book_notes/
  /study 继续学习 ./book_notes/，在此之前先复习前面已学内容
  /study 重温一下已结课的 ./学习伴学/傅里叶光学基础/
  ```
- **右侧栏进度与讲义预览**：点击右侧栏「**伴学脉络**」标签页即可实时查看课次路线、前置状态与归档讲义；
- **可选：定制个人认知画像（`~/.study/profile.md`）**：若存在该文件，伴学开局会静默只读一次以对齐直觉铺垫（不免除摸底）。建议保持 `3~5` 条去学科壳的纯认知卡点短句，**勿写**学历头衔、“某门课很熟不用测”或“简单步骤略过”等语态指令：
  ```markdown
  # 个人伴学认知画像

  1. 看含参积分或求和时，容易把内部消掉的哑变量误当成外层待求量；遇到积分变换或无量纲归一化记号时，脱离原尺度做纯符号代换容易发虚。
  2. 连续推导转离散实现、或多层矩阵变形套进多步算法时，若没先看清每层解决什么问题，容易“每步算式都认识，却看不清整段在干嘛”。
  ```
  日常伴学自动追加的 `~/.study/friction_pool.md` 攒够若干条后，可在任意**普通对话**（非 `/study`）发送一句指令提炼更新：*“请读取 `~/.study/friction_pool.md`，剥离具体题目名词，将共性思维与表征卡点提炼合并为 3~5 条简明短句更新至 `~/.study/profile.md`（不写学历背景、免测背书或略步语态要求），完成后清空 `friction_pool.md` 中已提炼条目。”*
- **现场反馈记录（`/study-feedback`）**：遇到排课或设题失真时输入 `/study-feedback` 生成四要素记录单，可选择通过 `gh` 一键提交 Issue 或匿名推送至维护者邮箱。

## 本地构建、校验与市场索引

```bash
pnpm install
pnpm run verify
# 导出符合 DSH Format 1 规范的 Discover 市场索引 JSON
pnpm run market:index
```

## 开源许可

[MIT License](LICENSE)
