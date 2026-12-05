# 伴学科学绘图与原图展示细则（DSH 插件版）

由主干 [SKILL.md](../skills/study/SKILL.md) 在需要绘制科学配图（曲线、热力图、几何矢量、含数学公式框图）或搬运原件图示时调用 `study_read_workflow` 按需加载（无公式纯文字流程、时序或依赖图直接由主干内联 `Mermaid` 代码块，不走本规程）。

---

## 一、原图搬运与临时落点

- **原件已有清晰图示**：原件现成清晰图优先直接复制或干净裁取至临时目录（不改动原件）；不宜直用或需合并多图补标关键关系时，调用 `study_render_plot` 用 `plotCode` 绘制 `.svg`。
- **临时落点与图内底线**：伴读期间，调用 `study_render_plot` 一律省略 `svgPath` 存入系统临时目录，复制或裁取的原图同样按 `<课题或单元短名>_第XX课_图名.<后缀>` 先放临时区，不提前写入工作区。标注清晰不压线，单图配色克制，同课多图同一量固定同色，图内正负号与字母跟正文算式一致。

---

## 二、Python 绘图施工清单（`study_render_plot`）

1. **内置底座接口与构图**：`study_render_plot` 沙箱已预导入 `numpy as np`、`matplotlib.pyplot as plt`、`plot_helper as ph`；内置 `COLORS`、`BWR_CMAP`、`SEQ_CMAP`、`new_fig()`、`new_subplots(r,c)`、`new_3d_fig()`、`new_diagram()`、`vec2d`、`vec3d_drop`、`draw_box`、`flow_arrow`、`heatmap`、`note_box`、`label_point`；按内容自由选用内置原语（如 `new_diagram / draw_box / flow_arrow`）或原生 `fig, ax` 构图，框图简明清晰、不超前塞入未讲概念，末尾将画布赋给 `fig` 即自动碰撞自检并文字转曲导出精简 `.svg`。
2. **脚本算准真值与自检**：数值曲线与几何矢量图在 `plotCode` 中由原式算出坐标、方向和特征点，并对关键正负、几何关系或极值特征点加 `assert` 自检，不凭心算手填方向或区域标签；缺 `uv` 时提示用户先安装 `uv`。
3. **碰撞复核与回退**：常规二维图无告警时免读图检查；三维图（跳过像素防撞）或工具返回 `[plot_helper 自检提示]` 碰撞、穿框、图例重叠提醒时，调坐标或精简文案重跑；若反复受阻难以排净，及时改拆简图、换数表或交用户定夺。

---

## 三、原位展示与确认入库

1. **对话原位展示**：回复正文中不裸贴 `<svg>` 源码标签，紧贴对应段落下方输出工具返回的标准 Markdown 图片引用 `` `![图注](路径)` `` 原位渲染。
2. **确认落盘入库**：仅在用户确认导出独立讲义时，按 [archiving.md](archiving.md) 将对应课次配图存入目标目录 `assets/`。
