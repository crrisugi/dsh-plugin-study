# dsh-plugin-study

面向 **DeepSeek Harness (`@deepseek-ai/dsh`)** 的理工及专业技术通用伴学插件。将“关键底座摸底与学情落盘 + 本地个人认知画像 + 主干讲义推演与受控 Matplotlib/Mermaid 配图 + 右侧栏伴学脉络抽屉”打包为开箱即用的 Cordis 插件。

## 核心能力

1. **显式零污染双技能（`study` + `study-feedback`）与本地个人画像闭环**：
   - 日常编程与常规问答完全隐身（`modelInvocable: false`），仅当用户输入 `/study` 或 `/study-feedback` 时触发（孤立单点小问题直接简答，免建蓝图与探针）；
   - 分卡伴学按四步推进：首轮发出主线 `1~3` 道关键前置探针 $\rightarrow$ 将真实摸底学情与路线写入 `00_伴学脉络蓝图.md`、同步右侧抽屉并同轮开讲首卡 $\rightarrow$ 主干机制推演（纯文字流程直接内联原生 `Mermaid`，科学曲线与含公式框图走 `plot_helper.py` 导出 `.svg`） $\rightarrow$ 推进中途仅向蓝图与抽屉追加一行收获，结课或暂停时按需逐张分步归档单卡讲义并记录个体理解卡点；
   - 支持 `/study 画像` 在用户主目录 `~/.study/` 下纯本地维护 `profile.md`（常驻热只读画像）与 `friction_pool.md`（冷追加原始卡点池），跨项目对齐语态与易混点，所有学情数据绝不外发。
2. **三项受控工具接管真按需外挂、沙箱绘图与抽屉同步**：
   - `study_read_workflow`：按需加载 `long-corpus`（百页长卷总图）、`plotting`（科学绘图与原图展示）、`archiving`（蓝图维护与单卡分步落盘）与 `profile`（个人认知画像与卡点池）四份外挂规程；
   - `study_render_plot`：在隔离临时沙箱调用内置 `plot_helper.py`（经 `uv run`，支持曲线/热力图/几何矢量、含数学公式框图、文字转曲与穿框/碰撞体检），导出精简 `.svg` 返回标准 Markdown `![图注](路径)` 原位渲染；
   - `study_sync_blueprint`：实时同步会话蓝图、摸底学情与单卡收获（支持 `卡 02_0.1` 先修卡与 `卡 01.1` 子卡编号），并在归档单卡时顺带执行磁盘配图实存（兼容 `.svg / .png / .jpg / .webp`）与缩进公式等排版硬伤自检。
3. **Web UI 右侧栏「伴学脉络」抽屉（`./client`）**：
   - 实时同步当前会话蓝图（支持自定义工作区相对笔记目录 `notesDir`）并自动扫描 `./学习伴学/*/00_伴学脉络蓝图.md` 与 `./学习笔记/*/00_伴学脉络蓝图.md`；
   - 清晰区分 `已学完`（已记蓝图一行收获）与 `已归档`（已生成单卡 `.md` 可预览），支持快捷复制“继续 / 先停下收尾 / `/study 画像`”指令、自然讲义归档卡分段及 `.svg` / 搬运位图原图同屏安全预览；在 TUI / Headless 模式下自动优雅降级。
4. **轻量更新感知（零 LLM Token、不打断伴学）**：
   - 插件后端在初始化后异步检查新版（`24` 小时成功缓存 / `6` 小时失败负缓存，经 GitHub Releases 重定向头探测并回退 npm `dist-tags`），绝不阻塞宿主启动；
   - 发现严格新版时，仅在右侧栏抽屉顶部展示一行主题自适应提示横幅（附 Release 说明链接与“7 天内不提醒”按钮），不自动覆盖本地安装；可设环境变量 `DSH_STUDY_NO_UPDATE_CHECK=1` 或 `NO_UPDATE_NOTIFIER=1` 禁用（`CI` 环境默认关闭）。

## 环境要求

- DeepSeek Harness（`@deepseek-ai/dsh`）Web / Desktop / TUI 运行时；
- Node.js `>= 20.12.0`；
- [uv](https://docs.astral.sh/uv/)（用于按需隔离运行 `plot_helper.py` 科学绘图环境）。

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

启动 `dsh web` 后：
- 在对话框输入 `/study` 并附上公式截图、论文段落或源码，即可开始伴学；
- 点击右侧栏「**伴学脉络**」标签页即可实时查看卡片路线、前置状态与归档进度；
- 需要记录伴学现场反馈时输入 `/study-feedback` 生成四要素记录单，并可选择通过 `gh` 一键提交 Issue 或匿名推送反馈。

## 本地构建、校验与市场索引

```bash
pnpm install
pnpm run verify
# 导出符合 DSH Format 1 规范的 Discover 市场索引 JSON
pnpm run market:index
```

## 开源许可

[MIT License](LICENSE)
