import { execFile } from 'node:child_process'
import * as fs from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import * as os from 'node:os'
import * as path from 'node:path'
import { promisify } from 'node:util'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { registerStudyApi } from '../src/api.js'
import { BlueprintStore, isSafeWorkspaceRealpath, parseBlueprintMarkdown } from '../src/blueprint-store.js'
import { CardPreview } from '../src/client/card-preview.js'
import { buildSessionFileAddress, sendPromptThroughSessions } from '../src/client/index.js'
import { notifyStudyRefresh, subscribeStudyRefresh } from '../src/client/refresh-bus.js'
import { svgToSafeDataUrl } from '../src/client/sanitize-svg.js'
import { SvgLightbox } from '../src/client/svg-lightbox.js'
import { StudyPlotToolView, StudySyncToolView } from '../src/client/tool-views.js'
import { WORKFLOW_TOPICS } from '../src/contract.js'
import { loadBundledSkills, parseSkillMarkdown } from '../src/skills.js'
import { createStudyTools, DSH_PLOT_TMP_DIR } from '../src/tools.js'
import { isLoopbackHostname, isTrustedApiRequest } from '../src/trust-fence.js'
import { extractTagFromLocation, isStrictlyNewer, UpdateChecker } from '../src/update-checker.js'

const execFileAsync = promisify(execFile)

describe('bundled skills', () => {
  it('loads study and study-feedback with modelInvocable disabled', async () => {
    const skills = await loadBundledSkills()
    expect(skills.map((s) => s.name)).toEqual(['study', 'study-feedback'])
    for (const sk of skills) {
      expect(sk.invocation?.modelInvocable).toBe(false)
      expect(sk.invocation?.userInvocable).toBe(true)
      expect(sk.content.length).toBeGreaterThan(200)
    }
    const study = skills.find((s) => s.name === 'study')
    expect(study?.content).not.toContain('单点小问题')
    expect(study?.content).not.toContain('洗稿')

    const fb = skills.find((s) => s.name === 'study-feedback')
    expect(fb?.content).toContain('crrisugi/dsh-plugin-study')
    expect(fb?.content).toContain('submit_feedback.py')
    expect(fb?.content).toContain('https://formspree.io/f/xrpqkvwl')
    expect(fb?.content).not.toContain('crrisugi/study-skill')
  })

  it('parses frontmatter fields accurately', () => {
    const parsed = parseSkillMarkdown('---\nname: demo\ndisable-model-invocation: true\ndescription: >-\n  line one\n  line two\n---\n# Body')
    expect(parsed.name).toBe('demo')
    expect(parsed.disableModelInvocation).toBe(true)
    expect(parsed.description).toBe('line one line two')
    expect(parsed.content).toBe('# Body')
  })
})

describe('blueprint store & markdown parser', () => {
  it('parses 00_伴学脉络蓝图.md and marks archived vs active cards', () => {
    const md = [
      '# 00｜学习脉络：傅里叶衍射基础',
      '> **学习材料**：ch02.pdf ｜ **默认深度**：标准推演',
      '- **核心问题**：理解角谱传播算子如何把空间卷积变成频域相乘。',
      '- **最小输入与范围设定**：二维方孔 `[0, 2]×[0, 2]`',
      '- **固定代入的具体数值**：`k0 = 2, z = 1`',
      '| 卡 01 | 空间脉冲响应 | 算清自由空间核函数 |',
      '| 卡 02 | 角谱传递函数（核心） | 切入频域看清倏逝波截断 |',
    ].join('\n')

    const view = parseBlueprintMarkdown(md, {
      key: 'ws:傅里叶衍射',
      fallbackTopic: '傅里叶衍射',
      archivedFiles: ['卡01_空间脉冲响应.md'],
      svgAssets: ['卡01_传播核.svg'],
      updatedAt: '2026-11-16T12:00:00.000Z',
    })

    expect(view.topicTitle).toBe('傅里叶衍射基础')
    expect(view.depthMode).toBe('标准推演')
    expect(view.currentCardId).toBe('卡 02')
    expect(view.cards[0]?.status).toBe('done')
    expect(view.cards[1]?.status).toBe('active')
    expect(view.cards[1]?.isCore).toBe(true)
  })

  it('distinguishes prereq _0.1 / subcard .1 numbering and avoids 0.x title collision', () => {
    const md = [
      '# 00｜学习脉络：先修与子卡编号测试',
      '> **学习材料**：ch01.md ｜ **默认深度**：标准推演',
      '- **代入的具体数值**：`a = 2, b = 3`',
      '| 卡 02_0.1 | 含参定积分（先修铺垫） | 分清外参与哑元 |',
      '| 卡 02_0.2 | 时间卷积（先修铺垫） | 算通翻转平移 |',
      '| 卡 02 | 时域本构关系 | 引入张量卷积 |',
      '| 卡 03.1_0.1 | 子卡先修（先修铺垫） | 补齐底座 |',
      '| 卡 03.1 | 机制甲 | 独立展开 |',
    ].join('\n')

    const view = parseBlueprintMarkdown(md, {
      key: 'ws:编号测试',
      fallbackTopic: '编号测试',
      archivedFiles: ['卡02_0.1_含参定积分.md', '卡02_0.5倍频采样.md', '卡03.1_0.1_子卡先修.md'],
      svgAssets: [],
      updatedAt: '2026-11-22T10:00:00.000Z',
    })

    expect(view.toyExampleValues).toBe('`a = 2, b = 3`')
    expect(view.cards.map((c) => c.id)).toEqual(['卡 02_0.1', '卡 02_0.2', '卡 02', '卡 03.1_0.1', '卡 03.1'])
    expect(view.cards[0]?.archivedName).toBe('卡02_0.1_含参定积分.md')
    expect(view.cards[1]?.status).toBe('active')
    expect(view.cards[1]?.archivedName).toBeUndefined()
    expect(view.cards[2]?.archivedName).toBe('卡02_0.5倍频采样.md')
    expect(view.cards[3]?.archivedName).toBe('卡03.1_0.1_子卡先修.md')
    expect(view.cards[4]?.archivedName).toBeUndefined()
  })

  it('parses v0.7.0 第X课 4-column blueprint format and matches 第XX课_ archived files', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-lesson-mode-'))
    try {
      const notesDir = path.join(tmpDir, '学习伴学', '角谱传播')
      await fs.mkdir(notesDir, { recursive: true })
      const bp = [
        '# 00｜角谱传播与传递函数（进行中）',
        '> **材料出处**：goodman_ch3.pdf ｜ **符号约定**：exp(+ikz)',
        '## 一、当前学情快照',
        '- **已验实底座**：二维傅里叶变换线性与平移性质',
        '- **曾卡壳与打通桥梁**：空间频率与波矢分量折算通过直角三角形投影打通',
        '- **待补前置缺口**：无',
        '## 二、动态教学计划',
        '| 课次 | 主题与解决的问题 | 铺垫与拆课调整备注 | 状态 |',
        '| :--- | :--- | :--- | :---: |',
        '| 第 1_0.1 课 | 波矢几何投影 | 先修铺垫 | 已完成 |',
        '| 第 1 课 | 亥姆霍兹频域常微分方程（核心） | 算清传播波与倏逝波分界 | 已完成 |',
        '| 第 2 课 | 瑞利-索末菲卷积核对偶 | 对比空域核与频域乘子 | 待学 |',
        '## 三、各课关键结论留底',
        '- **第 1_0.1 课**：方向余弦平方和为 1 决定纵向波数实虚部切换。',
        '- **第 1 课**：超出 1/λ 的高频分量呈指数衰减，不携带远场行波能量。',
      ].join('\n')
      await fs.writeFile(path.join(notesDir, '00_伴学脉络蓝图.md'), bp, 'utf-8')
      await fs.writeFile(path.join(notesDir, '第01_0.1课_波矢几何投影.md'), '# 第 01_0.1 课｜波矢几何投影\n', 'utf-8')

      const store = new BlueprintStore()
      const views = await store.listBlueprints({ cwd: tmpDir })
      expect(views).toHaveLength(1)
      const view = views[0]!
      expect(view.topicTitle).toBe('角谱传播与传递函数')
      expect(view.material).toBe('goodman_ch3.pdf')
      expect(view.probedSummary).toContain('已验实底座：二维傅里叶变换线性与平移性质')
      expect(view.cards.map((c) => c.id)).toEqual(['第 01_0.1 课', '第 01 课', '第 02 课'])
      expect(view.cards[0]).toMatchObject({
        id: '第 01_0.1 课',
        status: 'done',
        archivedName: '第01_0.1课_波矢几何投影.md',
        takeaway: '方向余弦平方和为 1 决定纵向波数实虚部切换。',
      })
      expect(view.cards[1]).toMatchObject({
        id: '第 01 课',
        status: 'done',
        isCore: true,
        takeaway: '超出 1/λ 的高频分量呈指数衰减，不携带远场行波能量。',
      })
      expect(view.cards[1]?.archivedName).toBeUndefined()
      expect(view.currentCardId).toBe('第 02 课')
      expect(view.cards[2]?.status).toBe('active')

      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => tmpDir }),
      })
      const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!
      const syncRes = (await syncTool.execute(
        {
          topicTitle: '角谱传播与传递函数',
          notesDir: './学习伴学/角谱传播',
          coreProblem: '频域传播因子推导',
          currentCardId: '第 02 课',
          cards: [
            { id: '第 1_0.1 课', title: '波矢几何投影', summary: '先修铺垫', status: 'done', archivedName: '第01_0.1课_波矢几何投影.md' },
            { id: '第 1 课', title: '亥姆霍兹频域常微分方程（核心）', summary: '算清分界', status: 'done' },
            { id: '第 2 课', title: '瑞利-索末菲卷积核对偶', summary: '对比对偶', status: 'active' },
          ],
        },
        { agent: { id: 's-lesson' } } as never,
      )) as { warnings?: string[] }
      expect(syncRes.warnings).toBeUndefined()
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('syncs session blueprints and reads workspace blueprints safely', async () => {
    const store = new BlueprintStore()
    const synced = store.syncSessionBlueprint({
      sessionId: 'sess-1',
      topicTitle: '矩阵求导',
      depthMode: '标准推演',
      coreProblem: '核对广播求和梯度',
      currentCardId: '卡 01',
      cards: [{ id: '卡 01', title: '广播梯度', summary: '沿复制轴求和' }],
    })
    expect(synced.currentCardId).toBe('卡 01')

    const list = await store.listBlueprints({ sessionId: 'sess-1' })
    expect(list).toHaveLength(1)
    expect(list[0]?.key).toBe('session:sess-1')
  })

  it('supports custom relative notesDir and rejects path traversal', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-notesdir-test-'))
    try {
      const customDir = path.join(tmpDir, 'notes', '光学专题')
      await fs.mkdir(path.join(customDir, 'assets'), { recursive: true })
      await fs.writeFile(
        path.join(customDir, '00_伴学脉络蓝图.md'),
        '# 00｜学习脉络：角谱衍射\n> **学习材料**：spw.md ｜ **默认深度**：标准推演\n| 卡 01 | 初值分解 | 算清二维拆谱 |',
        'utf-8',
      )
      await fs.writeFile(
        path.join(customDir, '卡01_初值分解.md'),
        '# 卡 01｜初值分解\n\n- 核心结论\n![相量图](assets/卡01_相量.svg)',
        'utf-8',
      )
      await fs.writeFile(
        path.join(customDir, 'assets', '卡01_相量.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg"><circle cx="5" cy="5" r="3"/></svg>',
        'utf-8',
      )

      const store = new BlueprintStore()
      store.recordSessionCwd('sess-custom', tmpDir)
      store.syncSessionBlueprint({
        sessionId: 'sess-custom',
        topicTitle: '角谱衍射',
        notesDir: './notes/光学专题',
        depthMode: '标准推演',
        coreProblem: '理解平面波谱拆解',
        currentCardId: '卡 01',
        cards: [{ id: '卡 01', title: '初值分解', summary: '算清二维拆谱', status: 'done' }],
      })

      const views = await store.listBlueprints({ sessionId: 'sess-custom', cwd: tmpDir })
      const sessionView = views.find((v) => v.key === 'session:sess-custom')
      const wsView = views.find((v) => v.key === 'ws:notes/光学专题')
      expect(sessionView?.cards[0]?.archivedName).toBe('卡01_初值分解.md')
      expect(sessionView?.svgAssets).toContain('卡01_相量.svg')
      expect(wsView?.cards[0]?.archivedName).toBe('卡01_初值分解.md')

      const cardFromSession = await store.readArchivedCard({
        key: 'session:sess-custom',
        archivedName: '卡01_初值分解.md',
        sessionId: 'sess-custom',
      })
      const cardFromWs = await store.readArchivedCard({
        key: 'ws:notes/光学专题',
        archivedName: '卡01_初值分解.md',
        cwd: tmpDir,
      })
      expect(cardFromSession?.title).toContain('初值分解')
      expect(cardFromWs?.svgRefs).toEqual(['卡01_相量.svg'])
      expect(cardFromSession?.inlineSvgs?.['卡01_相量.svg']).toContain('<circle')

      const svg = await store.readSvgAsset({
        key: 'ws:notes/光学专题',
        assetName: '卡01_相量.svg',
        cwd: tmpDir,
      })
      expect(svg).toContain('<circle')

      store.syncSessionBlueprint({
        sessionId: 'sess-bad',
        topicTitle: '越界测试',
        notesDir: '../outside',
        depthMode: '标准推演',
        coreProblem: '拦截父级越界路径',
        cards: [],
      })
      const blockedCard = await store.readArchivedCard({
        key: 'session:sess-bad',
        archivedName: '卡01_初值分解.md',
        cwd: tmpDir,
      })
      expect(blockedCard).toBeNull()
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })
})

describe('trust fence', () => {
  it('allows loopback hosts and rejects external origins', () => {
    expect(isLoopbackHostname('localhost')).toBe(true)
    expect(isLoopbackHostname('127.0.0.1')).toBe(true)
    expect(isLoopbackHostname('evil.example.com')).toBe(false)

    expect(isTrustedApiRequest({ headers: { host: '127.0.0.1:4321', origin: 'http://127.0.0.1:4321' } })).toBe(true)
    expect(isTrustedApiRequest({ headers: { host: 'localhost:4321', origin: 'https://evil.com' } })).toBe(false)
    expect(isTrustedApiRequest({ headers: { host: 'localhost:4321', 'sec-fetch-site': 'cross-site' } })).toBe(false)
  })
})

describe('study tools', () => {
  it('reads all 3 bundled workflows and renders plotCode SVG output safely', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-study-test-'))
    try {
      const store = new BlueprintStore()
      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => tmpDir }),
      })
      expect(tools.map((t) => t.name)).toEqual([
        'study_read_workflow',
        'study_render_plot',
        'study_sync_blueprint',
      ])
      const workflowTool = tools.find((t) => t.name === 'study_read_workflow')!
      const plotTool = tools.find((t) => t.name === 'study_render_plot')!

      expect(WORKFLOW_TOPICS).toEqual(['long-corpus', 'plotting', 'archiving'])
      for (const workflow of WORKFLOW_TOPICS) {
        const res = (await workflowTool.execute({ workflow }, { agent: { id: 's1' } } as never)) as { content: string }
        expect(res.content.length).toBeGreaterThan(200)
      }

      const plotRes = (await plotTool.execute(
        {
          plotCode: [
            'fig, ax = ph.new_diagram()',
            "b1 = ph.draw_box(ax, (2.6, 2.4), '输入场 $E_0$')",
            "b2 = ph.draw_box(ax, (7.4, 2.4), '角谱 $A(k_x)$')",
            "ph.flow_arrow(ax, b1, b2, label='FFT')",
          ].join('\n'),
          svgPath: './学习伴学/测试/assets/卡01_状态.svg',
          caption: '状态图',
        },
        { agent: { id: 's1' } } as never,
      )) as { path: string; markdownImage: string }

      expect(plotRes.path).toBe('./学习伴学/测试/assets/卡01_状态.svg')
      expect(plotRes.markdownImage).toBe('![状态图](./学习伴学/测试/assets/卡01_状态.svg)')
      const written = await fs.readFile(path.join(tmpDir, '学习伴学/测试/assets/卡01_状态.svg'), 'utf-8')
      expect(written).toContain('<svg')
      expect(written).not.toContain('<script')

      await expect(
        plotTool.execute(
          {
            plotCode: '   ',
          },
          { agent: { id: 's1' } } as never,
        ),
      ).rejects.toThrow(/plotCode/)
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('validates disk links during study_sync_blueprint and reports missing files without breaking sync', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-sync-validate-'))
    try {
      const notesDir = path.join(tmpDir, '学习笔记', '校验测试')
      await fs.mkdir(path.join(notesDir, 'assets'), { recursive: true })
      await fs.writeFile(
        path.join(notesDir, '00_伴学脉络蓝图.md'),
        '# 00｜学习脉络：测试\n| 卡 01 | 基础 | 算例 |',
        'utf-8',
      )
      await fs.writeFile(
        path.join(notesDir, '卡01_基础.md'),
        '# 卡 01｜基础\n![缺失图](assets/卡01_缺失.svg)',
        'utf-8',
      )

      const store = new BlueprintStore()
      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => tmpDir }),
      })
      const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!

      const resWithWarn = (await syncTool.execute(
        {
          topicTitle: '校验测试',
          notesDir: './学习笔记/校验测试',
          depthMode: '标准推演',
          coreProblem: '核对断链告警',
          currentCardId: '',
          cards: [
            { id: '卡 01', title: '基础', summary: '算例', status: 'done', archivedName: '卡01_基础.md' },
            { id: '卡 02', title: '进阶', summary: '漏档', status: 'done' },
          ],
        },
        { agent: { id: 's-warn' } } as never,
      )) as { syncedCards: number; warnings?: string[] }

      expect(resWithWarn.syncedCards).toBe(2)
      expect(resWithWarn.warnings).toHaveLength(2)
      expect(resWithWarn.warnings?.join('\n')).toContain('assets/卡01_缺失.svg')
      expect(resWithWarn.warnings?.join('\n')).toContain('卡 02')

      await fs.writeFile(
        path.join(notesDir, 'assets', '卡01_缺失.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg"><rect width="4" height="4"/></svg>',
        'utf-8',
      )
      const resClean = (await syncTool.execute(
        {
          topicTitle: '校验测试',
          notesDir: './学习笔记/校验测试',
          depthMode: '标准推演',
          coreProblem: '核对断链告警',
          currentCardId: '',
          cards: [{ id: '卡 01', title: '基础', summary: '算例', status: 'done', archivedName: '卡01_基础.md' }],
        },
        { agent: { id: 's-warn' } } as never,
      )) as { syncedCards: number; warnings?: string[] }

      expect(resClean.warnings).toBeUndefined()

      await fs.writeFile(path.join(notesDir, 'assets', '卡01_原图.png'), Buffer.from('\x89PNG\r\n\x1a\nfake', 'binary'))
      await fs.writeFile(
        path.join(notesDir, '卡01_基础.md'),
        '# 卡 01｜基础（原位置：第 3.2 节）\n\n## 引出核心式\n\n对应原文式 (3.12)！\n\n![修复图](assets/卡01_缺失.svg)\n\n![原图](assets/卡01_原图.png)\n',
        'utf-8',
      )
      const resWithBitmapOk = (await syncTool.execute(
        {
          topicTitle: '校验测试',
          notesDir: './学习笔记/校验测试',
          depthMode: '标准推演',
          coreProblem: '核对原图内联预览与独立可读放行',
          currentCardId: '',
          cards: [{ id: '卡 01', title: '基础', summary: '算例', status: 'done', archivedName: '卡01_基础.md' }],
        },
        { agent: { id: 's-warn' } } as never,
      )) as { warnings?: string[] }
      expect(resWithBitmapOk.warnings).toBeUndefined()

      const cardWithBitmap = await store.readArchivedCard({
        key: 'session:s-warn',
        archivedName: '卡01_基础.md',
        sessionId: 's-warn',
      })
      expect(cardWithBitmap?.inlineImages?.['卡01_原图.png']).toMatch(/^data:image\/png;base64,/)
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('warns on 4+ space indented math lines while allowing valid math blocks, fenced code, and unsplit lists', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-indented-math-'))
    try {
      const notesDir = path.join(tmpDir, '学习伴学', '排版防呆')
      await fs.mkdir(notesDir, { recursive: true })
      await fs.writeFile(
        path.join(notesDir, '00_伴学脉络蓝图.md'),
        '# 00｜学习脉络：缩进公式测试\n| 卡 01 | 断块公式 | 拦截测试 |\n| 卡 02 | 合法结构 | 放行测试 |\n',
        'utf-8',
      )
      await fs.writeFile(
        path.join(notesDir, '卡01_断块公式.md'),
        [
          '# 卡 01｜断块公式',
          '',
          '1. **步骤**：',
          '   - 子项：',
          '',
          '$$',
          'a = b',
          '$$',
          '',
          '     这里有公式 $x$。',
          '',
        ].join('\n'),
        'utf-8',
      )
      await fs.writeFile(
        path.join(notesDir, '卡02_合法结构.md'),
        [
          '# 卡 02｜合法结构',
          '',
          '$$',
          '    \\begin{aligned}',
          '    a &= b + $c$',
          '    \\end{aligned}',
          '$$',
          '',
          '```markdown',
          '    code $x$',
          '```',
          '',
          '1. a',
          '   - b',
          '',
          '     c $x$',
          '',
        ].join('\n'),
        'utf-8',
      )

      const store = new BlueprintStore()
      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => tmpDir }),
      })
      const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!

      const res = (await syncTool.execute(
        {
          topicTitle: '缩进公式测试',
          notesDir: './学习伴学/排版防呆',
          depthMode: '标准推演',
          coreProblem: '校验含公式缩进代码块拦截',
          currentCardId: '',
          cards: [
            { id: '卡 01', title: '断块公式', summary: '拦截测试', status: 'done', archivedName: '卡01_断块公式.md' },
            { id: '卡 02', title: '合法结构', summary: '放行测试', status: 'done', archivedName: '卡02_合法结构.md' },
          ],
        },
        { agent: { id: 's-indent' } } as never,
      )) as { warnings?: string[] }

      expect(res.warnings).toHaveLength(1)
      expect(res.warnings?.[0]).toContain('卡01_断块公式.md')
      expect(res.warnings?.[0]).toContain('缩进代码块')
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('recognizes skipped cards marked as 未落盘 in blueprint recap without missing-file warnings', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-skipped-card-'))
    try {
      const notesDir = path.join(tmpDir, '学习伴学', '跳过存盘')
      await fs.mkdir(notesDir, { recursive: true })
      const bpContent = [
        '# 00｜学习脉络：跳过存盘测试',
        '',
        '> **学习材料**：test.pdf',
        '',
        '## 一、核心问题、直接借用前提与摸底学情',
        '- **核心问题**：核对末置分步归档前的未落盘卡解析',
        '- **摸底学情与待补盲区**：单步求导已验实，含参积分需顺手拆细',
        '',
        '## 二、卡片学习顺序',
        '| 顺序 | 卡片主题 | 这一步主要搞懂什么 |',
        '| :--- | :--- | :--- |',
        '| 卡 01 | 核心直觉 | 建立直观理解 |',
        '| 卡 02 | 进阶推导 | 核对关键公式 |',
        '',
        '## 三、已学主线与阶段收获',
        '- **卡 01（核心直觉）**：先立清基本直觉并给卡 02 铺垫。（未落盘）',
        '',
      ].join('\n')
      await fs.writeFile(path.join(notesDir, '00_伴学脉络蓝图.md'), bpContent, 'utf-8')

      const store = new BlueprintStore()
      const list = await store.listBlueprints({ cwd: tmpDir })
      expect(list).toHaveLength(1)
      expect(list[0]?.depthMode).toBe('')
      expect(list[0]?.probedSummary).toBe('单步求导已验实，含参积分需顺手拆细')
      expect(list[0]?.cards[0]).toMatchObject({
        id: '卡 01',
        status: 'done',
        takeaway: '先立清基本直觉并给卡 02 铺垫。',
      })
      expect(list[0]?.cards[0]?.archivedName).toBeUndefined()
      expect(list[0]?.cards[1]).toMatchObject({ id: '卡 02', status: 'active' })

      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => tmpDir }),
      })
      const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!

      const resSkippedOk = (await syncTool.execute(
        {
          topicTitle: '跳过存盘测试',
          notesDir: './学习伴学/跳过存盘',
          coreProblem: '核对未落盘卡放行与缺卡告警',
          probedSummary: '单步求导已验实，含参积分需顺手拆细',
          currentCardId: '',
          cards: [
            { id: '卡 01', title: '核心直觉', summary: '建立直观理解', status: 'done', takeaway: '立清基本直觉' },
            { id: '卡 02', title: '进阶推导', summary: '核对关键公式', status: 'done' },
          ],
        },
        { agent: { id: 's-skip' } } as never,
      )) as { warnings?: string[] }

      expect(resSkippedOk.warnings).toHaveLength(1)
      expect(resSkippedOk.warnings?.[0]).toContain('卡 02')
      expect(resSkippedOk.warnings?.[0]).not.toContain('卡 01')
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })
})

describe('update checker & overview passthrough', () => {
  it('compares semver strictly and parses GitHub release tag redirects', () => {
    expect(isStrictlyNewer('0.2.1', '0.2.0')).toBe(true)
    expect(isStrictlyNewer('0.2.0', '0.2.0')).toBe(false)
    expect(isStrictlyNewer('0.2.0', '0.3.0')).toBe(false)
    expect(isStrictlyNewer('0.2.0', '0.2.0-rc.1')).toBe(true)
    expect(isStrictlyNewer('0.2.0-rc.1', '0.2.0')).toBe(false)
    expect(extractTagFromLocation('https://github.com/crrisugi/dsh-plugin-study/releases/tag/v0.3.0')).toBe('v0.3.0')
    expect(extractTagFromLocation('https://github.com/crrisugi/dsh-plugin-study/releases')).toBeNull()
  })

  it('probes GitHub 302 Location, respects TTL/negative cache, falls back to npm, and handles opt-out & failures', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-update-test-'))
    try {
      const cachePath = path.join(tmpDir, 'update-check.json')
      let clock = 1_700_000_000_000
      let fetchCalls = 0

      const checker = new UpdateChecker({
        currentVersion: '0.2.0',
        cachePath,
        env: {},
        now: () => clock,
        fetchFn: async () => {
          fetchCalls += 1
          return new Response(null, {
            status: 302,
            headers: { location: 'https://github.com/crrisugi/dsh-plugin-study/releases/tag/v0.3.0' },
          })
        },
      })

      const first = await checker.checkNow()
      expect(first.updateAvailable).toBe(true)
      expect(first.latestVersion).toBe('0.3.0')
      expect(first.releaseUrl).toBe('https://github.com/crrisugi/dsh-plugin-study/releases/tag/v0.3.0')
      expect(fetchCalls).toBe(1)

      // Within 24h TTL: uses cache without calling fetch
      clock += 60_000
      const cached = await checker.checkNow()
      expect(cached.latestVersion).toBe('0.3.0')
      expect(fetchCalls).toBe(1)

      // Dev-ahead installation never triggers downgrade prompt
      const aheadChecker = new UpdateChecker({
        currentVersion: '0.4.0',
        cachePath,
        env: {},
        now: () => clock,
        fetchFn: async () => {
          throw new Error('should not hit network while cache valid')
        },
      })
      await aheadChecker.loadFromCache()
      expect(aheadChecker.getStatus().updateAvailable).toBe(false)

      // GitHub 404 fallback to npm dist-tags
      const npmCache = path.join(tmpDir, 'npm-fallback.json')
      const npmChecker = new UpdateChecker({
        currentVersion: '0.2.0',
        cachePath: npmCache,
        env: {},
        now: () => clock,
        fetchFn: async (input) => {
          const url = String(input)
          if (url.includes('releases/latest')) {
            return new Response(null, { status: 404 })
          }
          return new Response(JSON.stringify({ latest: '0.3.1' }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          })
        },
      })
      const npmRes = await npmChecker.checkNow()
      expect(npmRes.updateAvailable).toBe(true)
      expect(npmRes.latestVersion).toBe('0.3.1')

      // Network failure fail-open + 6h negative cache
      const errCache = path.join(tmpDir, 'err-cache.json')
      let errFetchCalls = 0
      const errChecker = new UpdateChecker({
        currentVersion: '0.2.0',
        cachePath: errCache,
        env: {},
        now: () => clock,
        fetchFn: async () => {
          errFetchCalls += 1
          throw new Error('network down')
        },
      })
      const errRes = await errChecker.checkNow()
      expect(errRes.updateAvailable).toBe(false)
      expect(errFetchCalls).toBe(2) // HEAD releases/latest + npm fallback
      clock += 60_000
      await errChecker.checkNow()
      expect(errFetchCalls).toBe(2) // negative cache prevented retry

      // Opt-out env var suppresses network checks completely
      let optOutCalls = 0
      const optOutChecker = new UpdateChecker({
        currentVersion: '0.2.0',
        cachePath: path.join(tmpDir, 'opt-out.json'),
        env: { DSH_STUDY_NO_UPDATE_CHECK: '1' },
        fetchFn: async () => {
          optOutCalls += 1
          return new Response(null, { status: 302 })
        },
      })
      await optOutChecker.checkNow(true)
      expect(optOutCalls).toBe(0)
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('exposes update status in /overview API response', async () => {
    const store = new BlueprintStore()
    let registeredHandler: ((req: IncomingMessage, res: ServerResponse) => Promise<void> | void) | undefined
    registerStudyApi(
      {
        register(route) {
          registeredHandler = route.handler
          return () => {}
        },
      },
      {
        store,
        getUpdateInfo: () => ({
          currentVersion: '0.2.0',
          latestVersion: '0.3.0',
          updateAvailable: true,
          releaseUrl: 'https://github.com/crrisugi/dsh-plugin-study/releases/tag/v0.3.0',
          checkedAt: '2026-11-20T07:00:00.000Z',
        }),
      },
    )

    let statusCode = 0
    let bodyText = ''
    const mockReq = {
      method: 'GET',
      url: '/study-plugin/api/overview',
      headers: { host: '127.0.0.1:4321' },
    } as unknown as IncomingMessage
    const mockRes = {
      setHeader: () => {},
      end: (chunk?: string) => {
        bodyText = chunk ?? ''
      },
      set statusCode(code: number) {
        statusCode = code
      },
      get statusCode() {
        return statusCode
      },
    } as unknown as ServerResponse

    await registeredHandler?.(mockReq, mockRes)
    expect(statusCode).toBe(200)
    const json = JSON.parse(bodyText) as { ok: boolean; update?: { latestVersion: string; updateAvailable: boolean } }
    expect(json.ok).toBe(true)
    expect(json.update?.updateAvailable).toBe(true)
    expect(json.update?.latestVersion).toBe('0.3.0')
  })
})

describe('hardened blueprint isolation, check_notes single-source, client safety & market feed', () => {
  it('isolates cross-topic switches on the same sessionId and prevents ws key collisions across scan roots', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-topic-iso-'))
    try {
      const rootA = path.join(tmpDir, '学习伴学', '光学')
      const rootB = path.join(tmpDir, '学习笔记', '光学')
      await fs.mkdir(rootA, { recursive: true })
      await fs.mkdir(rootB, { recursive: true })
      await fs.writeFile(
        path.join(rootA, '00_伴学脉络蓝图.md'),
        '# 00｜几何光学（进行中）\n| 第 1 课 | 费马原理 | 变分极值 | 待学 |\n',
        'utf-8',
      )
      await fs.writeFile(
        path.join(rootB, '00_伴学脉络蓝图.md'),
        '# 00｜波动光学（进行中）\n| 第 1 课 | 惠更斯包络 | 次波干涉 | 待学 |\n',
        'utf-8',
      )

      const store = new BlueprintStore()
      const wsViews = await store.listBlueprints({ cwd: tmpDir })
      expect(wsViews.map((v) => v.key).sort()).toEqual(['ws:学习伴学/光学', 'ws:学习笔记/光学'])

      // Topic A synced with notesDir, material, svg, and takeaway
      store.syncSessionBlueprint({
        sessionId: 'sess-switch',
        topicTitle: '傅里叶光学',
        material: 'goodman.pdf',
        notesDir: './学习伴学/光学',
        coreProblem: '频域衍射核',
        probedSummary: '底座扎实',
        currentCardId: '第 01 课',
        cards: [{ id: '第 1 课', title: '角谱', summary: '分解平面波', status: 'done', takeaway: 'A课题结论' }],
      })
      store.recordSessionSvg('sess-switch', 'topicA.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>')

      // Switch to Topic B in the same session (pure in-chat study without notesDir/material/takeaway)
      const switched = store.syncSessionBlueprint({
        sessionId: 'sess-switch',
        topicTitle: '凸优化对偶理论',
        coreProblem: '拉格朗日鞍点条件',
        currentCardId: null,
        cards: [
          { id: '第 1 课', title: '共轭函数', summary: '支撑超平面', status: 'pending' },
          { id: '第 2 课', title: 'KKT 条件', summary: '互补松弛', status: 'pending' },
        ],
      })

      expect(switched.notesDir).toBeUndefined()
      expect(switched.material).toBe('')
      expect(switched.probedSummary).toBe('')
      expect(switched.svgAssets).toEqual([])
      expect(switched.currentCardId).toBeNull()
      expect(switched.cards[0]?.status).toBe('pending')
      expect(switched.cards[0]?.takeaway).toBeUndefined()
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true })
    }
  })

  it('parses multi-line snapshot/takeaway sub-bullets, keeps Step 1.1 pending plan unactivated, and preserves custom statusText', () => {
    const md = [
      '# 00｜变分推断与 ELBO（进行中）',
      '> **材料出处**：bishop_ch10.pdf',
      '## 一、当前学情快照',
      '- **已验实底座**：',
      '  - KL 散度非负性与琴生不等式',
      '  - 条件概率乘法分解',
      '- **待补前置缺口**：平均场分解独立性假设仍待验实',
      '## 二、动态教学计划',
      '| 课次 | 主题与解决的问题 | 铺垫与拆课调整备注 | 状态 |',
      '| :--- | :--- | :--- | :---: |',
      '| 第 1 课 | 对数边缘似然拆解 | 导出 ELBO 下界 | 待学 |',
      '| 第 2 课 | 平均场坐标上升 | 逐因子更新 | 待学 |',
    ].join('\n')

    const pendingPlan = parseBlueprintMarkdown(md, {
      key: 'ws:学习伴学/变分推断',
      notesDir: '学习伴学/变分推断',
      fallbackTopic: '变分推断',
      archivedFiles: [],
      svgAssets: [],
      updatedAt: '2026-12-05T00:00:00.000Z',
    })
    expect(pendingPlan.currentCardId).toBeNull()
    expect(pendingPlan.cards.every((c) => c.status === 'pending')).toBe(true)
    expect(pendingPlan.probedSummary).toContain('KL 散度非负性与琴生不等式')
    expect(pendingPlan.probedSummary).toContain('平均场分解独立性假设仍待验实')

    const customActiveMd = [
      '# 00｜变分推断与 ELBO（进行中）',
      '## 二、动态教学计划',
      '| 课次 | 主题 | 备注 | 状态 |',
      '| :--- | :--- | :--- | :---: |',
      '| 第 1 课 | 对数边缘似然拆解 | 导出 ELBO | 已完成 |',
      '| 第 2 课 | 平均场坐标上升 | 卡在期望算子 | 断点拆解中 |',
      '## 三、各课关键结论留底',
      '- **第 1 课**：',
      '  - 对数似然等于 ELBO 加后验 KL 散度',
      '  - 最大化 ELBO 等价于最小化近似后验与真后验的 KL 距离',
    ].join('\n')

    const activeView = parseBlueprintMarkdown(customActiveMd, {
      key: 'ws:学习伴学/变分推断',
      fallbackTopic: '变分推断',
      archivedFiles: [],
      svgAssets: [],
      updatedAt: '2026-12-05T00:00:00.000Z',
    })
    expect(activeView.currentCardId).toBe('第 02 课')
    expect(activeView.cards[0]?.takeaway).toContain('最大化 ELBO 等价于最小化近似后验与真后验的 KL 距离')
    expect(activeView.cards[1]?.status).toBe('active')
    expect(activeView.cards[1]?.statusText).toBe('断点拆解中')
  })

  it('rejects workspace symlink/junction escapes and handles single-source check_notes partial export + temp staging', async () => {
    const wsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-ws-guard-'))
    const outsideDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-outside-secret-'))
    try {
      await fs.writeFile(path.join(outsideDir, '00_伴学脉络蓝图.md'), '# 00｜外部机密\n', 'utf-8')
      const linkParent = path.join(wsDir, '学习伴学')
      await fs.mkdir(linkParent, { recursive: true })
      const linkTarget = path.join(linkParent, '越界软链')
      let linkCreated = false
      try {
        await fs.symlink(outsideDir, linkTarget, process.platform === 'win32' ? 'junction' : 'dir')
        linkCreated = true
      } catch {
        linkCreated = false
      }
      if (linkCreated) {
        expect(await isSafeWorkspaceRealpath(wsDir, linkTarget)).toBe(false)
        const store = new BlueprintStore()
        const scanned = await store.listBlueprints({ cwd: wsDir })
        expect(scanned.find((v) => v.topicTitle.includes('外部机密'))).toBeUndefined()
      }

      // Single-source check_notes:
      // 1) Normal end-of-course sync without exported .md files produces zero false missing-card warnings
      const topicDir = path.join(wsDir, '学习伴学', '选课归档')
      await fs.mkdir(topicDir, { recursive: true })
      await fs.writeFile(
        path.join(topicDir, '00_伴学脉络蓝图.md'),
        [
          '# 00｜选课归档测试（已结课）',
          '| 课次 | 主题 | 备注 | 状态 |',
          '| :--- | :--- | :--- | :---: |',
          '| 第 1 课 | 基础铺垫 | 口头过关不导讲义 | 已完成 |',
          '| 第 2 课 | 核心机制（核心） | 重点导出 | 已完成 |',
        ].join('\n'),
        'utf-8',
      )

      const store = new BlueprintStore()
      const tools = createStudyTools({
        store,
        getWorkingDirectory: () => ({ ensure: async () => wsDir }),
      })
      const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!

      const sealNoExport = (await syncTool.execute(
        {
          topicTitle: '选课归档测试',
          notesDir: './学习伴学/选课归档',
          coreProblem: '核对不导讲义结课时零误报',
          currentCardId: '',
          cards: [
            { id: '第 1 课', title: '基础铺垫', summary: '口头过关', status: 'done' },
            { id: '第 2 课', title: '核心机制', summary: '重点推导', status: 'done' },
          ],
        },
        { agent: { id: 's-partial' } } as never,
      )) as { activeCard: string; warnings?: string[] }
      expect(sealNoExport.activeCard).toBe('已结课')
      expect(sealNoExport.warnings).toBeUndefined()

      // 2) Partial core-lesson export stages SVG from DSH_PLOT_TMP_DIR and only checks expected lesson
      await fs.mkdir(DSH_PLOT_TMP_DIR, { recursive: true })
      const stagedSvgName = `第02课_自动入库_${Date.now()}.svg`
      const stagedTempPath = path.join(DSH_PLOT_TMP_DIR, stagedSvgName)
      await fs.writeFile(
        stagedTempPath,
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="3"/></svg>\n',
        'utf-8',
      )
      await fs.writeFile(
        path.join(topicDir, '第02课_核心机制.md'),
        `# 第 02 课｜核心机制\n\n独立正文说明。\n\n![核心配图](assets/${stagedSvgName})\n`,
        'utf-8',
      )

      try {
        const partialOk = (await syncTool.execute(
          {
            topicTitle: '选课归档测试',
            notesDir: './学习伴学/选课归档',
            coreProblem: '核对核心课部分导出与临时图自动入库',
            currentCardId: '',
            verifyArchive: true,
            expectCards: ['第 02 课'],
            cards: [
              { id: '第 1 课', title: '基础铺垫', summary: '口头过关', status: 'done' },
              { id: '第 2 课', title: '核心机制', summary: '重点推导', status: 'done', archivedName: '第02课_核心机制.md' },
            ],
          },
          { agent: { id: 's-partial' } } as never,
        )) as { warnings?: string[] }
        expect(partialOk.warnings).toBeUndefined()
        const copiedStat = await fs.stat(path.join(topicDir, 'assets', stagedSvgName))
        expect(copiedStat.size).toBeGreaterThan(20)

        // 3) Full export (verifyArchive: true without partial expectCards) enforces 'all' blueprint completed lessons
        const fullMissing = (await syncTool.execute(
          {
            topicTitle: '选课归档测试',
            notesDir: './学习伴学/选课归档',
            coreProblem: '核对全量导出缺课拦截',
            currentCardId: '',
            verifyArchive: true,
            cards: [
              { id: '第 2 课', title: '核心机制', summary: '重点推导', status: 'done', archivedName: '第02课_核心机制.md' },
            ],
          },
          { agent: { id: 's-partial' } } as never,
        )) as { warnings?: string[] }
        expect(fullMissing.warnings?.join('\n')).toContain('第 01 课 尚未落盘')
      } finally {
        await fs.rm(stagedTempPath, { force: true })
      }
    } finally {
      await fs.rm(wsDir, { recursive: true, force: true })
      await fs.rm(outsideDir, { recursive: true, force: true })
    }
  })

  it('renders CardPreview with isolated <img> SVG data URLs, tilde fences, GFM tables, ordered lists, and builds DSH native file addresses', async () => {
    const maliciousSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(2)</script><foreignObject><div>bad</div></foreignObject><rect width="10" height="10"/></svg>'
    const dataUrl = svgToSafeDataUrl(maliciousSvg)
    expect(dataUrl).toMatch(/^data:image\/svg\+xml;base64,/)
    const decoded = Buffer.from(dataUrl.replace(/^data:image\/svg\+xml;base64,/, ''), 'base64').toString('utf-8')
    expect(decoded).not.toContain('<script')
    expect(decoded).not.toContain('foreignObject')
    expect(decoded).not.toContain('onload=')
    expect(decoded).toContain('<rect')

    const html = renderToStaticMarkup(
      CardPreview({
        detail: {
          cardId: '第01课_测试',
          title: '第 01 课｜测试',
          markdown: [
            '# 第 01 课｜Markdown 预览增强',
            '',
            '1. 第一步推导',
            '2. 第二步验算',
            '',
            '| 量 | 含义 |',
            '| :--- | :--- |',
            '| `k_z` | 纵向波数 |',
            '',
            '~~~mermaid',
            'graph LR',
            '  A --> B',
            '~~~',
            '',
            '![安全矢量图](assets/test(1).svg)',
          ].join('\n'),
          svgRefs: ['test(1).svg'],
          inlineSvgs: { 'test(1).svg': maliciousSvg },
        },
      }),
    )

    expect(html).toContain('<table class="dsh-study-md-table">')
    expect(html).toContain('纵向波数')
    expect(html).toContain('Mermaid 源码')
    expect(html).toContain('1.</span><span>第一步推导')
    expect(html).toContain('<img src="data:image/svg+xml;base64,')
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('<script')

    expect(buildSessionFileAddress('sess-01', './学习伴学/角谱传播/第01课_波矢.md')).toBe(
      `dsh-resource://file/session/sess-01/${encodeURIComponent('学习伴学')}/${encodeURIComponent('角谱传播')}/${encodeURIComponent('第01课_波矢.md')}`,
    )

    // Verify Format 1 market feed script emits valid multi-version output without ignored dist-tags
    const repoRoot = path.resolve(import.meta.dirname, '..')
    const { stdout } = await execFileAsync(process.execPath, [
      path.join(repoRoot, 'scripts', 'generate-market-entry.mjs'),
    ])
    const marketDoc = JSON.parse(stdout) as {
      format: number
      plugins: Array<Record<string, unknown> & { versions: Array<{ version: string }> }>
    }
    expect(marketDoc.format).toBe(1)
    expect(marketDoc.plugins[0]).not.toHaveProperty('dist-tags')
    expect(marketDoc.plugins[0]?.versions.length).toBeGreaterThanOrEqual(1)
  })

  it('projects compact tool presentationMeta, direct session prompt sender, refresh bus, and SVG lightbox without duplicate inline charts', async () => {
    const store = new BlueprintStore()
    const tools = createStudyTools({ store })
    const plotTool = tools.find((t) => t.name === 'study_render_plot')!
    const syncTool = tools.find((t) => t.name === 'study_sync_blueprint')!
    const readTool = tools.find((t) => t.name === 'study_read_workflow')!

    expect(readTool.presentCall?.({ workflow: 'plotting' })).toMatchObject({
      card: 'generic',
      kind: 'read',
      title: '读取伴学规程：plotting',
    })

    const plotMeta = plotTool.output.presentationMeta?.(
      { caption: '相量叠加矢量图' },
      {
        path: 'C:/tmp/dsh-plugin-study-plots/study_plot_demo.svg',
        bytes: 4096,
        markdownImage: '![相量叠加矢量图](C:/tmp/dsh-plugin-study-plots/study_plot_demo.svg)',
        warnings: ['图内文字重叠'],
      },
    ) as { dshStudyPlot?: Record<string, unknown> }
    expect(plotMeta.dshStudyPlot).toMatchObject({
      version: 1,
      assetName: 'study_plot_demo.svg',
      caption: '相量叠加矢量图',
      bytes: 4096,
      warnings: ['图内文字重叠'],
    })

    const syncMeta = syncTool.output.presentationMeta?.(
      { topicTitle: '傅里叶光学' },
      { syncedCards: 3, activeCard: '第 02 课', warnings: [] },
    ) as { dshStudySync?: Record<string, unknown> }
    expect(syncMeta.dshStudySync).toMatchObject({
      version: 1,
      topicTitle: '傅里叶光学',
      syncedCards: 3,
      activeCard: '第 02 课',
      warnings: [],
    })

    // Compact toolview renders status + zoom affordance WITHOUT duplicating large inline <img>/<svg> in chat
    const plotHtml = renderToStaticMarkup(
      createElement(StudyPlotToolView, {
        phase: 'done',
        sessionId: 'sess-ui',
        block: { meta: plotMeta },
      }),
    )
    expect(plotHtml).toContain('相量叠加矢量图')
    expect(plotHtml).toContain('4.0 KB')
    expect(plotHtml).toContain('自检提醒 1')
    expect(plotHtml).toContain('放大查看')
    expect(plotHtml).not.toContain('<img')
    expect(plotHtml).not.toContain('<svg')

    const syncHtml = renderToStaticMarkup(
      createElement(StudySyncToolView, {
        phase: 'done',
        sessionId: 'sess-ui',
        block: { meta: syncMeta },
        onOpenStudyTab: () => {},
      }),
    )
    expect(syncHtml).toContain('傅里叶光学')
    expect(syncHtml).toContain('第 02 课（共 3 课）')
    expect(syncHtml).toContain('打开脉络栏')

    // Lightbox modal markup
    const lbHtml = renderToStaticMarkup(
      createElement(SvgLightbox, {
        title: '全屏测试图',
        src: 'data:image/svg+xml;base64,PHN2Zy8+',
        onClose: () => {},
      }),
    )
    expect(lbHtml).toContain('role="dialog"')
    expect(lbHtml).toContain('全屏测试图')
    expect(lbHtml).toContain('关闭 (Esc)')

    // Direct session prompt sender + graceful fallback
    const sent: Array<{ sid: string; text: string }> = []
    const ok = await sendPromptThroughSessions(
      {
        scope: (sid) => ({
          get: () => ({
            send: async (prompt) => {
              sent.push({ sid, text: prompt })
            },
          }),
        }),
      },
      'sess-42',
      '1',
    )
    expect(ok).toBe(true)
    expect(sent).toEqual([{ sid: 'sess-42', text: '1' }])
    expect(await sendPromptThroughSessions(undefined, 'sess-42', '1')).toBe(false)

    // Event-driven refresh bus
    const refreshed: Array<string | undefined> = []
    const unsub = subscribeStudyRefresh((sid) => refreshed.push(sid))
    notifyStudyRefresh('sess-42')
    unsub()
    notifyStudyRefresh('sess-ignored')
    expect(refreshed).toEqual(['sess-42'])

    // Session replay fallback reads unarchived temp SVG from DSH_PLOT_TMP_DIR
    await fs.mkdir(DSH_PLOT_TMP_DIR, { recursive: true })
    const replaySvgName = `study_replay_${Date.now()}.svg`
    const replaySvgPath = path.join(DSH_PLOT_TMP_DIR, replaySvgName)
    await fs.writeFile(replaySvgPath, '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>\n', 'utf-8')
    try {
      const recovered = await store.readSvgAsset({
        key: 'session:fresh-after-restart',
        assetName: replaySvgName,
      })
      expect(recovered).toContain('<svg')
    } finally {
      await fs.rm(replaySvgPath, { force: true })
    }
  })
})
