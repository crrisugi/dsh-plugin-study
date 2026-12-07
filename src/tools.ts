import { spawn } from 'node:child_process'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import {
  DSH_PLOT_TMP_DIR,
  extractCardTokenFromId,
  isSafeWorkspaceRealpath,
  parseRecapInfo,
  resolveSafeRelativeDir,
  type BlueprintStore,
} from './blueprint-store.js'
import {
  WORKFLOW_TOPICS,
  type CardStatus,
  type ProbeStatus,
  type WorkflowTopic,
} from './contract.js'
import { resolveAssetsDir } from './skills.js'

export { DSH_PLOT_TMP_DIR }

export interface ToolsServiceLike {
  register(tool: ToolDefinition): () => void
}

export interface WorkingDirectoryServiceLike {
  ensure(agent: unknown, signal?: AbortSignal): Promise<string>
}

function sessionOf(exec: unknown): string {
  const agent = (exec as { agent?: { id?: unknown } } | undefined)?.agent
  return typeof agent?.id === 'string' && agent.id.length > 0 ? agent.id : 'default'
}

function stripDangerousSvgMarkup(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
}

function assertNoPrivateGlyphs(svg: string): void {
  if (svg.includes('STIXNonUnicode') || /[\uE000-\uF8FF]/.test(svg)) {
    throw new Error(
      'SVG 包含浏览器不可见的 STIXNonUnicode / 私有区缺字（常见于 Matplotlib 的 \\mathcal/\\mathscr/\\mathbb），请改用常规字母如 V_I、V_II 后重试。',
    )
  }
}

function resolveSafeOutputSvgPath(cwd: string, svgPath: string | undefined, fallbackName: string): {
  absPath: string
  displayPath: string
  assetName: string
  inWorkspace: boolean
} {
  if (!svgPath || !svgPath.trim()) {
    const absPath = path.join(DSH_PLOT_TMP_DIR, fallbackName)
    return {
      absPath,
      displayPath: absPath.replace(/\\/g, '/'),
      assetName: fallbackName,
      inWorkspace: false,
    }
  }
  const normalized = svgPath.trim()
  if (!normalized.toLowerCase().endsWith('.svg')) {
    throw new Error('svgPath must end with .svg')
  }
  const absCwd = path.resolve(cwd)
  const resolved = path.resolve(absCwd, normalized)
  const rel = path.relative(absCwd, resolved)
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('svgPath must stay within the current workspace directory')
  }
  return {
    absPath: resolved,
    displayPath: './' + rel.replace(/\\/g, '/'),
    assetName: path.basename(resolved),
    inWorkspace: true,
  }
}

function runProcess(
  cmd: string,
  args: readonly string[],
  env: NodeJS.ProcessEnv,
  signal?: AbortSignal,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, [...args], {
      env,
      signal,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString('utf-8')
    })
    child.stderr.on('data', (chunk: Buffer) => {
      stderr += chunk.toString('utf-8')
    })
    child.on('error', (err) => reject(err))
    child.on('close', (code) => resolve({ code: code ?? 1, stdout, stderr }))
  })
}

function runUvPython(projectDir: string, scriptPath: string, signal?: AbortSignal): Promise<{ code: number; stdout: string; stderr: string }> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONUTF8: '1',
    UV_PROJECT_ENVIRONMENT: path.join(os.tmpdir(), 'dsh-plugin-study-uv-venv'),
  }
  return runProcess('uv', ['run', '--project', projectDir, scriptPath], env, signal)
}

async function runStdlibPython(
  scriptPath: string,
  scriptArgs: readonly string[],
  signal?: AbortSignal,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PYTHONDONTWRITEBYTECODE: '1',
    PYTHONUTF8: '1',
  }
  const candidates: Array<{ cmd: string; args: string[] }> =
    process.platform === 'win32'
      ? [
          { cmd: 'python', args: [scriptPath, ...scriptArgs] },
          { cmd: 'python3', args: [scriptPath, ...scriptArgs] },
          { cmd: 'uv', args: ['run', '--no-project', 'python', scriptPath, ...scriptArgs] },
        ]
      : [
          { cmd: 'python3', args: [scriptPath, ...scriptArgs] },
          { cmd: 'python', args: [scriptPath, ...scriptArgs] },
          { cmd: 'uv', args: ['run', '--no-project', 'python', scriptPath, ...scriptArgs] },
        ]

  let lastErr: unknown
  for (const cand of candidates) {
    try {
      const res = await runProcess(cand.cmd, cand.args, env, signal)
      // Windows App Execution Alias stub for python/python3 exits with 9009 when uninstalled
      if (cand.cmd !== 'uv' && (res.code === 9009 || (res.code === 127 && !res.stdout.trim()))) {
        continue
      }
      return res
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'ENOENT') {
        lastErr = err
        continue
      }
      throw err
    }
  }
  throw lastErr ?? new Error('未检测到 python 或 uv 环境，无法执行归档体检脚本 check_notes.py。')
}

async function runArchiveCheckNotes(opts: {
  checkNotesScript: string
  cwd: string
  notesDir: string
  expectCards: readonly string[]
  signal?: AbortSignal | undefined
}): Promise<string[]> {
  const safe = resolveSafeRelativeDir(opts.cwd, opts.notesDir)
  if (!safe) {
    return [`notesDir "${opts.notesDir}" 不是合法的工作区相对子目录，未执行归档校验。`]
  }
  if (!(await isSafeWorkspaceRealpath(opts.cwd, safe.absDir))) {
    return [`notesDir "${opts.notesDir}" 包含越界软链或目录联接，已拒绝执行归档校验。`]
  }
  try {
    await fs.stat(safe.absDir)
  } catch {
    return [`目录 ${safe.relPosix} 尚未创建，无法核对蓝图与归档讲义。`]
  }

  const cliArgs: string[] = [
    safe.absDir,
    '--json',
    '--temp-dir',
    DSH_PLOT_TMP_DIR,
    '--temp-dir',
    os.tmpdir(),
  ]
  if (opts.expectCards.length > 0) {
    cliArgs.push('--expect-cards', opts.expectCards.join(','))
  }

  try {
    const res = await runStdlibPython(opts.checkNotesScript, cliArgs, opts.signal)
    const trimmed = res.stdout.trim()
    if (trimmed.startsWith('{')) {
      const parsed = JSON.parse(trimmed) as {
        errors?: unknown
        warnings?: unknown
      }
      const errs = Array.isArray(parsed.errors) ? parsed.errors.map(String) : []
      const warns = Array.isArray(parsed.warnings) ? parsed.warnings.map(String) : []
      return [...errs, ...warns]
    }
    if (res.code !== 0) {
      return [`归档体检未通过 (exit ${res.code})：${(res.stderr || res.stdout).trim()}`]
    }
    return []
  } catch (err) {
    return [`执行归档体检失败：${err instanceof Error ? err.message : String(err)}`]
  }
}

export function createStudyTools(opts: {
  store: BlueprintStore
  getWorkingDirectory?: (() => WorkingDirectoryServiceLike | undefined) | undefined
}): ToolDefinition[] {
  const assetsDir = resolveAssetsDir()
  const workflowsDir = path.join(assetsDir, 'workflows')
  const pyProjectDir = path.join(assetsDir, 'python')
  const checkNotesScript = path.join(pyProjectDir, 'check_notes.py')

  const readWorkflowTool = defineTool({
    name: 'study_read_workflow',
    description:
      '按需读取内置的 3 份伴学专项流程细则：long-corpus（长卷伴学总图）、plotting（科学绘图与原图展示）、archiving（结课独立讲义分步整理归档）。',
    parameters: {
      workflow: {
        type: 'string',
        enum: [...WORKFLOW_TOPICS],
        required: true,
        description: '流程文件名（不含 .md 后缀）：long-corpus、plotting 或 archiving。',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          workflow: { type: 'string', required: true },
          content: { type: 'string', required: true },
        },
      },
      render: (_args, value) => [{ type: 'text', text: value.content }],
    },
    presentCall: (args) => {
      const wf = typeof (args as { workflow?: unknown } | null)?.workflow === 'string'
        ? (args as { workflow: string }).workflow
        : '专项规程'
      return { card: 'generic', kind: 'read', title: `读取伴学规程：${wf}` }
    },
    presentResult: (args, result) => {
      if (result.isError) return undefined
      const wf = typeof (args as { workflow?: unknown } | null)?.workflow === 'string'
        ? (args as { workflow: string }).workflow
        : '专项规程'
      return { card: 'generic', title: `已加载伴学规程：${wf}` }
    },
    isConcurrencySafe: () => true,
    execute: async (args) => {
      const workflow = args.workflow as WorkflowTopic
      if (!WORKFLOW_TOPICS.includes(workflow)) {
        throw new Error(`Unknown workflow topic: ${String(args.workflow)}`)
      }
      const wfPath = path.join(workflowsDir, `${workflow}.md`)
      const content = await fs.readFile(wfPath, 'utf-8')
      return { workflow, content }
    },
  })

  const renderPlotTool = defineTool({
    name: 'study_render_plot',
    description:
      '在独立临时目录中调用内置 plot_helper.py（经 uv）绘制科学曲线、热力图、几何矢量或含数学公式框图，自动文字转曲并防撞体检后导出紧凑 .svg 矢量图，返回 Markdown 引用路径（无公式纯文字流程图请直接输出 Mermaid 代码块）。',
    timeoutMs: 60_000,
    parameters: {
      plotCode: {
        type: 'string',
        required: true,
        description:
          'Python 绘图代码（已预导入 numpy as np、matplotlib.pyplot as plt、plot_helper as ph；将最终画布赋给变量 fig 即可自动导出）。',
      },
      svgPath: {
        type: 'string',
        description:
          '工作区相对保存路径（仅收尾确认归档时使用，如 ./学习伴学/傅里叶光学/assets/傅里叶_第01课_相量.svg）。伴读展示与纯会话伴读省略以存入临时目录。',
      },
      caption: {
        type: 'string',
        description: '简短图注文字，用于拼装返回的 ![图注](路径)。',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          path: { type: 'string', required: true },
          bytes: { type: 'number', required: true },
          markdownImage: { type: 'string', required: true },
          stdout: { type: 'string' },
          warnings: {
            type: 'array',
            items: { type: 'string' },
            description: 'plot_helper 返回的布局碰撞、穿框或越界快检提醒。',
          },
        },
      },
      render: (_args, value) => {
        const lines = [`SVG generated (${value.bytes} bytes): ${value.markdownImage}`]
        if (typeof value.stdout === 'string' && value.stdout.trim()) {
          lines.push(`脚本输出：\n${value.stdout.trim()}`)
        }
        const warnList = Array.isArray(value.warnings) ? value.warnings : []
        if (warnList.length > 0) {
          lines.push(`SVG 快检提醒（请按提示修正后重画）：\n- ${warnList.join('\n- ')}`)
        }
        return [{ type: 'text', text: lines.join('\n\n') }]
      },
      presentationMeta: (args, value) => {
        const rawCaption = typeof args.caption === 'string' ? args.caption.trim() : ''
        const caption = rawCaption || '伴学矢量配图'
        const displayPath = String(value.path ?? '')
        const assetName = path.posix.basename(displayPath.replace(/\\/g, '/'))
        const warnList = Array.isArray(value.warnings) ? value.warnings.map(String) : []
        return {
          dshStudyPlot: {
            version: 1,
            assetName,
            caption,
            path: displayPath,
            bytes: Number(value.bytes ?? 0),
            warnings: warnList,
          },
        }
      },
    },
    presentCall: (args) => {
      const rawCaption = typeof (args as { caption?: unknown } | null)?.caption === 'string'
        ? (args as { caption: string }).caption.trim()
        : ''
      return {
        card: 'generic',
        kind: 'execute',
        title: rawCaption ? `绘制科学配图：${rawCaption}` : '绘制科学配图',
      }
    },
    presentResult: (args, result) => {
      if (result.isError) return undefined
      const rawCaption = typeof (args as { caption?: unknown } | null)?.caption === 'string'
        ? (args as { caption: string }).caption.trim()
        : ''
      return {
        card: 'generic',
        title: rawCaption ? `已生成科学配图：${rawCaption}` : '已生成科学配图',
      }
    },
    execute: async (args, exec) => {
      const sessionId = sessionOf(exec)
      const wdSvc = opts.getWorkingDirectory?.()
      const cwd = wdSvc ? await wdSvc.ensure((exec as { agent?: unknown }).agent, exec.signal) : process.cwd()
      opts.store.recordSessionCwd(sessionId, cwd)

      const plotCode = typeof args.plotCode === 'string' ? args.plotCode.trim() : ''
      if (!plotCode) {
        throw new Error('plotCode must be a non-empty Python script')
      }

      const fallbackName = `study_plot_${Date.now()}.svg`
      const target = resolveSafeOutputSvgPath(cwd, args.svgPath, fallbackName)
      if (target.inWorkspace && !(await isSafeWorkspaceRealpath(cwd, target.absPath))) {
        throw new Error('svgPath target traverses a symlink or junction outside the current workspace')
      }
      const caption = args.caption?.trim() || '伴学矢量配图'

      let finalSvg = ''
      let scriptStdout = ''
      let warnings: string[] = []
      const tmpSandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-study-py-'))
      try {
        const pyFile = path.join(tmpSandbox, 'render_job.py')
        const tmpSvg = path.join(tmpSandbox, 'out.svg')
        const helperDirPosix = pyProjectDir.replace(/\\/g, '/')
        const tmpSvgPosix = tmpSvg.replace(/\\/g, '/')
        const wrapper = [
          'import pathlib, sys',
          `sys.path.insert(0, ${JSON.stringify(helperDirPosix)})`,
          'import numpy as np',
          'import matplotlib.pyplot as plt',
          'import plot_helper as ph',
          `__study_out_svg = pathlib.Path(${JSON.stringify(tmpSvgPosix)})`,
          plotCode,
          'if not __study_out_svg.exists():',
          '    _target_fig = globals().get("fig") or plt.gcf()',
          '    ph.save_svg(_target_fig, __study_out_svg)',
          '',
        ].join('\n')
        await fs.writeFile(pyFile, wrapper, 'utf-8')
        let res: { code: number; stdout: string; stderr: string }
        try {
          res = await runUvPython(pyProjectDir, pyFile, exec.signal)
        } catch (err) {
          const code = (err as NodeJS.ErrnoException).code
          if (code === 'ENOENT') {
            throw new Error('未检测到 uv 环境，请先安装 uv (https://docs.astral.sh/uv/) 后再运行科学配图。')
          }
          throw err
        }
        if (res.code !== 0) {
          throw new Error(`Python 绘图执行失败 (exit ${res.code}):\n${res.stderr || res.stdout}`)
        }
        scriptStdout = res.stdout.trim()
        if (res.stderr.includes('[plot_helper 自检提示]')) {
          warnings = res.stderr
            .split(/\r?\n/)
            .filter((line) => line.includes('[plot_helper 自检提示]'))
            .flatMap((line) =>
              line
                .replace(/^.*\[plot_helper 自检提示\]\s*/, '')
                .split('；')
                .map((s) => s.trim())
                .filter(Boolean),
            )
        }
        finalSvg = stripDangerousSvgMarkup(await fs.readFile(tmpSvg, 'utf-8'))
      } finally {
        await fs.rm(tmpSandbox, { recursive: true, force: true }).catch(() => {})
      }

      await fs.mkdir(path.dirname(target.absPath), { recursive: true })
      if (target.inWorkspace && !(await isSafeWorkspaceRealpath(cwd, target.absPath))) {
        throw new Error('svgPath target traverses a symlink or junction outside the current workspace')
      }
      assertNoPrivateGlyphs(finalSvg)
      await fs.writeFile(target.absPath, finalSvg.endsWith('\n') ? finalSvg : `${finalSvg}\n`, 'utf-8')
      opts.store.recordSessionSvg(sessionId, target.assetName, finalSvg)

      const bytes = Buffer.byteLength(finalSvg, 'utf-8')
      const markdownImage = `![${caption}](${target.displayPath})`
      return {
        path: target.displayPath,
        bytes,
        markdownImage,
        ...(scriptStdout ? { stdout: scriptStdout } : {}),
        ...(warnings.length > 0 ? { warnings } : {}),
      }
    },
  })

  const syncBlueprintTool = defineTool({
    name: 'study_sync_blueprint',
    description:
      '将当前伴学的脉络蓝图、学情快照与各课关键结论同步至右侧栏「伴学脉络」抽屉；结课导出独立讲义时传 verifyArchive: true 触发内置 check_notes.py 自动入库临时配图与单一真源体检。',
    parameters: {
      topicTitle: {
        type: 'string',
        required: true,
        description: '伴学主题简短标题（平实概括要搞懂什么）。',
      },
      material: {
        type: 'string',
        description: '学习材料文件名或来源简述。',
      },
      notesDir: {
        type: 'string',
        description: '当前伴学笔记的工作区相对目录（如 "./学习伴学/傅里叶衍射"；纯会话伴读不落盘时省略）。',
      },
      depthMode: {
        type: 'string',
        description: '可选，仅用于用户口头指定特定详略或兼容旧蓝图时标注。',
      },
      coreProblem: {
        type: 'string',
        required: true,
        description: '简明概括的核心问题。',
      },
      probedSummary: {
        type: 'string',
        description: '当前学情快照简述（对应 00_伴学脉络蓝图.md 第一节学情快照）。',
      },
      currentCardId: {
        type: 'string',
        description: '当前正在推演的课次编号（如 "第 01 课"；计划待确认或全部结课时传空字符串）。',
      },
      verifyArchive: {
        type: 'boolean',
        description: '仅在导出独立讲义后设为 true，触发 check_notes.py 自动从临时区拷图入 assets/ 并执行落盘验收（日常学习同步省略）。',
      },
      expectCards: {
        type: 'array',
        items: { type: 'string' },
        description: '导出独立讲义时承诺落盘的课次列表（全量导出传 ["all"]，部分导出核心课次传如 ["第 01 课", "第 03 课"]）。',
      },
      cards: {
        type: 'array',
        required: true,
        description: '按依赖递进排列的课次清单。',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            id: { type: 'string', required: true, description: '如 "第 01 课"、"第 01_0.1 课"、"第 01.1 课"（兼容 "卡 01"）' },
            title: { type: 'string', required: true, description: '课次主题' },
            summary: { type: 'string', required: true, description: '解决的问题或铺垫拆课备注' },
            isCore: { type: 'boolean', description: '是否为核心推导或关键机制课' },
            status: {
              type: 'string',
              enum: ['pending', 'active', 'done'],
              description: '课次当前状态（已完成或已归档均传 done）',
            },
            statusText: {
              type: 'string',
              description: '可选自定义状态短语（如 "断点拆解中"）',
            },
            probeStatus: {
              type: 'string',
              enum: ['pending', 'probed', 'skipped'],
              description: '前置摸底状态：probed(已摸底)、skipped(免摸底)、pending(待摸底)',
            },
            probeReason: {
              type: 'string',
              description: '简短写明铺垫或摸底依据',
            },
            takeaway: {
              type: 'string',
              description: '本课关键结论与前提留底（对应蓝图第三节记录）',
            },
            archivedName: {
              type: 'string',
              description: '已归档导出的独立讲义文件名（如 "第01课_空间脉冲响应.md"，未导出独立文件时省略）',
            },
          },
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          syncedCards: { type: 'number', required: true },
          activeCard: { type: 'string', required: true },
          warnings: {
            type: 'array',
            items: { type: 'string' },
            description: '导出归档验收时返回的配图断链、漏导出或缩进公式告警。',
          },
        },
      },
      render: (_args, value) => {
        const base = `已同步伴学脉络至右侧栏（共 ${value.syncedCards} 课，当前焦点：${value.activeCard}）`
        const warnList = Array.isArray(value.warnings) ? value.warnings : []
        const text =
          warnList.length > 0
            ? `${base}\n归档验收提醒（请顺手核对修补）：\n- ${warnList.join('\n- ')}`
            : base
        return [{ type: 'text', text }]
      },
      presentationMeta: (args, value) => {
        const topicTitle = typeof args.topicTitle === 'string' && args.topicTitle.trim()
          ? args.topicTitle.trim()
          : '伴学课题'
        const warnList = Array.isArray(value.warnings) ? value.warnings.map(String) : []
        return {
          dshStudySync: {
            version: 1,
            topicTitle,
            syncedCards: Number(value.syncedCards ?? 0),
            activeCard: String(value.activeCard ?? ''),
            warnings: warnList,
          },
        }
      },
    },
    presentCall: (args) => {
      const topic = typeof (args as { topicTitle?: unknown } | null)?.topicTitle === 'string'
        ? (args as { topicTitle: string }).topicTitle.trim()
        : ''
      return {
        card: 'generic',
        kind: 'other',
        title: topic ? `同步伴学脉络：${topic}` : '同步伴学脉络',
      }
    },
    presentResult: (args, result) => {
      if (result.isError) return undefined
      const topic = typeof (args as { topicTitle?: unknown } | null)?.topicTitle === 'string'
        ? (args as { topicTitle: string }).topicTitle.trim()
        : '伴学脉络'
      return {
        card: 'generic',
        title: `已同步伴学脉络：${topic}`,
      }
    },
    execute: async (args, exec) => {
      const sessionId = sessionOf(exec)
      const wdSvc = opts.getWorkingDirectory?.()
      let resolvedCwd = opts.store.getSessionCwd(sessionId)
      if (wdSvc) {
        const cwd = await wdSvc.ensure((exec as { agent?: unknown }).agent, exec.signal).catch(() => undefined)
        if (cwd) {
          resolvedCwd = cwd
          opts.store.recordSessionCwd(sessionId, cwd)
        }
      }
      const rawCards = (args.cards ?? []) as Array<{
        id: string
        title: string
        summary: string
        isCore?: boolean
        status?: CardStatus
        statusText?: string
        probeStatus?: ProbeStatus
        probeReason?: string
        takeaway?: string
        archivedName?: string
      }>
      const notesDir = typeof args.notesDir === 'string' && args.notesDir.trim() ? args.notesDir.trim() : undefined
      const view = opts.store.syncSessionBlueprint({
        sessionId,
        topicTitle: String(args.topicTitle ?? ''),
        material: typeof args.material === 'string' ? args.material : undefined,
        notesDir,
        depthMode: typeof args.depthMode === 'string' ? args.depthMode : undefined,
        coreProblem: String(args.coreProblem ?? ''),
        probedSummary: typeof args.probedSummary === 'string' ? args.probedSummary : undefined,
        currentCardId: typeof args.currentCardId === 'string' && args.currentCardId ? args.currentCardId : null,
        cards: rawCards,
      })

      const explicitExpect = Array.isArray(args.expectCards)
        ? args.expectCards.map((s) => String(s).trim()).filter(Boolean)
        : []
      const hasArchivedCardArg = rawCards.some((c) => Boolean(c.archivedName && c.archivedName.trim()))

      let warnings: string[] = []
      if (args.verifyArchive !== false && notesDir && resolvedCwd) {
        let skippedTokens = new Set<string>()
        let hasDiskArchiveEvidence = false
        const safeNotes = resolveSafeRelativeDir(resolvedCwd, notesDir)
        if (safeNotes) {
          const bpRaw = await fs
            .readFile(path.join(safeNotes.absDir, '00_伴学脉络蓝图.md'), 'utf-8')
            .catch(() => '')
          if (bpRaw) {
            skippedTokens = parseRecapInfo(bpRaw).skipped
            if (skippedTokens.size > 0) hasDiskArchiveEvidence = true
          }
          if (!hasDiskArchiveEvidence) {
            const entries = await fs.readdir(safeNotes.absDir).catch(() => [] as string[])
            hasDiskArchiveEvidence = entries.some(
              (f) => f.toLowerCase().endsWith('.md') && f !== '00_伴学脉络蓝图.md',
            )
          }
        }

        const shouldVerifyArchive =
          Boolean(args.verifyArchive) ||
          explicitExpect.length > 0 ||
          hasArchivedCardArg ||
          (!view.currentCardId && hasDiskArchiveEvidence)

        if (shouldVerifyArchive) {
          let derivedExpect: string[] = explicitExpect
          if (derivedExpect.length === 0) {
            if (view.currentCardId && !args.verifyArchive) {
              // 课中同步仅对已显式提供归档文件的课次体检，不对尚未导出的课次误报缺卡
              derivedExpect = rawCards
                .filter((c) => Boolean(c.archivedName && c.archivedName.trim()))
                .map((c) => c.id)
            } else {
              const doneIds = view.cards
                .filter((c) => {
                  if (c.status !== 'done') return false
                  const tok = extractCardTokenFromId(c.id)
                  return !(tok && skippedTokens.has(tok))
                })
                .map((c) => c.id)
              derivedExpect = args.verifyArchive ? ['all', ...doneIds] : doneIds
            }
          }
          warnings = await runArchiveCheckNotes({
            checkNotesScript,
            cwd: resolvedCwd,
            notesDir,
            expectCards: derivedExpect,
            signal: exec.signal,
          })
        }
      }

      const allDone = view.cards.length > 0 && view.cards.every((c) => c.status === 'done')
      const activeLabel = view.currentCardId ?? (allDone ? '已结课' : '待开讲')

      return {
        syncedCards: view.cards.length,
        activeCard: activeLabel,
        ...(warnings.length > 0 ? { warnings } : {}),
      }
    },
  })

  return [readWorkflowTool, renderPlotTool, syncBlueprintTool]
}

export function registerStudyTools(
  toolsService: ToolsServiceLike,
  definitions: readonly ToolDefinition[],
): () => void {
  const disposers = definitions.map((def) => toolsService.register(def))
  return () => {
    for (const dispose of disposers) dispose()
  }
}
