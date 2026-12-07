import * as fsSync from 'node:fs'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import type { BlueprintCardItem, BlueprintView, CardDetailView, CardStatus, ProbeStatus } from './contract.js'

export const DSH_PLOT_TMP_DIR = path.join(os.tmpdir(), 'dsh-plugin-study-plots')

export interface SyncBlueprintInput {
  readonly sessionId: string
  readonly topicTitle: string
  readonly material?: string | undefined
  readonly notesDir?: string | undefined
  readonly depthMode?: string | undefined
  readonly coreProblem: string
  readonly probedSummary?: string | undefined
  readonly prerequisites?: readonly string[] | undefined
  readonly toyExampleRange?: string | undefined
  readonly toyExampleValues?: string | undefined
  readonly currentCardId?: string | null | undefined
  readonly cards: readonly {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly isCore?: boolean | undefined
    readonly status?: CardStatus | undefined
    readonly statusText?: string | undefined
    readonly probeStatus?: ProbeStatus | undefined
    readonly probeReason?: string | undefined
    readonly takeaway?: string | undefined
    readonly archivedName?: string | undefined
  }[]
}

interface SessionBlueprintState {
  view: BlueprintView
  notesDir?: string | undefined
  svgMap: Map<string, string>
  cardMarkdownMap: Map<string, { title: string; markdown: string }>
}

const MAX_SESSIONS = 64
const DEFAULT_WORKSPACE_ROOTS = ['学习伴学', '学习笔记'] as const

export function isSafeSingleSegment(segment: string): boolean {
  if (!segment || segment === '.' || segment === '..') return false
  return !/[\\/\0:]/.test(segment)
}

export function resolveSafeRelativeDir(
  cwd: string,
  relDir: string,
): { absDir: string; relPosix: string } | null {
  const trimmed = relDir.trim()
  if (!trimmed || /[\0:]/.test(trimmed) || path.isAbsolute(trimmed)) {
    return null
  }
  const absCwd = path.resolve(cwd)
  const absDir = path.resolve(absCwd, trimmed)
  const rel = path.relative(absCwd, absDir)
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) {
    return null
  }
  return { absDir, relPosix: rel.replace(/\\/g, '/') }
}

function isRealSubpath(realRoot: string, realCandidate: string): boolean {
  const rel = path.relative(realRoot, realCandidate)
  if (!rel) return true
  return !rel.startsWith('..') && !path.isAbsolute(rel)
}

export async function isSafeWorkspaceRealpath(cwd: string, targetPath: string): Promise<boolean> {
  let realCwd: string
  try {
    realCwd = await fs.realpath(cwd)
  } catch {
    return false
  }
  const absTarget = path.resolve(targetPath)
  if (!isRealSubpath(path.resolve(cwd), absTarget)) {
    return false
  }

  // Walk from workspace root down to targetPath, checking symlinks/junctions and realpaths on existing segments
  const relFromCwd = path.relative(path.resolve(cwd), absTarget)
  const segments = relFromCwd ? relFromCwd.split(path.sep).filter(Boolean) : []
  let cur = path.resolve(cwd)
  for (const seg of segments) {
    cur = path.join(cur, seg)
    try {
      const st = await fs.lstat(cur)
      if (st.isSymbolicLink()) {
        return false
      }
      const realCur = await fs.realpath(cur)
      if (!isRealSubpath(realCwd, realCur)) {
        return false
      }
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'ENOENT') {
        break
      }
      return false
    }
  }
  return true
}

const IMAGE_MIME_MAP: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}
const SUPPORTED_IMAGE_EXTS = new Set(['.svg', ...Object.keys(IMAGE_MIME_MAP)])
const UNSAVED_TAG_RE = /\s*[（(]\s*未落盘\s*[）)]\s*$/

const CARD_ID_BODY_SRC =
  '[0-9]+(?:\\.[1-9][0-9]*)?_0(?:\\.[1-9][0-9]*)?|[0-9]+(?:\\.0(?:[A-Za-z]|\\.[0-9]+)?|\\.[1-9][0-9]*)?'
const LESSON_ID_RE = new RegExp(`^第\\s*(${CARD_ID_BODY_SRC})\\s*课(?![\\d.A-Za-z_])`)
const LESSON_FILE_RE = new RegExp(`^第\\s*(${CARD_ID_BODY_SRC})\\s*课(?:[_\\-\\s]|$)`)
const PLAN_CARD_RE = new RegExp(`(?:^|卡\\s*)(${CARD_ID_BODY_SRC})(?![\\d.A-Za-z_])`)
const CARD_FILE_RE = new RegExp(`^卡\\s*(${CARD_ID_BODY_SRC})(?:[_\\-\\s]|$)`)
const PREREQ_NEW_RE = /^(\d+)(?:\.([1-9]\d*))?_0\.([1-9]\d*)$/
const PREREQ_OLD_UNDER_RE = /^(\d+)(?:\.([1-9]\d*))?_0$/
const PREREQ_OLD_DOT_RE = /^(\d+)\.0(?:([A-Za-z])|\.(\d+))?$/
const MAIN_CARD_RE = /^(\d+)(?:\.([1-9]\d*))?$/
const RECAP_HEADING_RE = /^##\s+.*(?:已学主线|结论留底)/
const RECAP_ENTRY_LESSON_RE = new RegExp(`^\\s*(?:[-*+]|\\d+[.)])\\s*\\**第\\s*(${CARD_ID_BODY_SRC})\\s*课(?![\\d.A-Za-z_])`)
const RECAP_ENTRY_CARD_RE = new RegExp(`^\\s*(?:[-*+]|\\d+[.)])\\s*\\**卡\\s*(${CARD_ID_BODY_SRC})(?![\\d.A-Za-z_])`)

export function extractSvgRefs(markdown: string): string[] {
  const svgRefs: string[] = []
  const re = /!\[[^\]]*\]\((?:<)?(?:assets\/|\.\/assets\/)([a-zA-Z0-9_\u4e00-\u9fa5.() -]+\.svg)(?:>)?\)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown)) !== null) {
    const name = m[1]?.trim()
    if (name && isSafeSingleSegment(name) && !svgRefs.includes(name)) {
      svgRefs.push(name)
    }
  }
  return svgRefs
}

export function extractBitmapImageRefs(markdown: string): string[] {
  const imgRefs: string[] = []
  const re = /!\[[^\]]*\]\((?:<)?(?:assets\/|\.\/assets\/)([a-zA-Z0-9_\u4e00-\u9fa5.() -]+\.(?:png|jpe?g|webp))(?:>)?\)/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(markdown)) !== null) {
    const name = m[1]?.trim()
    if (name && isSafeSingleSegment(name) && !imgRefs.includes(name)) {
      imgRefs.push(name)
    }
  }
  return imgRefs
}

export function normalizeNotesDirInput(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  let cleaned = raw.trim().replace(/\\/g, '/')
  while (cleaned.startsWith('./')) cleaned = cleaned.slice(2)
  cleaned = cleaned.replace(/\/+$/, '')
  if (!cleaned || /[\0:]/.test(cleaned) || cleaned.startsWith('/')) {
    return undefined
  }
  const parts = cleaned.split('/')
  if (parts.some((p) => !p || p === '.' || p === '..')) {
    return undefined
  }
  return parts.join('/')
}

function normalizeCardToken(rawToken: string): string {
  const trimmed = rawToken.trim()
  let m = PREREQ_NEW_RE.exec(trimmed)
  if (m?.[1] && m[3]) {
    const base = m[2] ? `${m[1].padStart(2, '0')}.${Number(m[2])}` : m[1].padStart(2, '0')
    return `${base}_0.${Number(m[3])}`
  }
  m = PREREQ_OLD_UNDER_RE.exec(trimmed)
  if (m?.[1]) {
    const base = m[2] ? `${m[1].padStart(2, '0')}.${Number(m[2])}` : m[1].padStart(2, '0')
    return `${base}_0`
  }
  m = PREREQ_OLD_DOT_RE.exec(trimmed)
  if (m?.[1]) {
    const base = m[1].padStart(2, '0')
    if (m[2]) return `${base}.0${m[2].toLowerCase()}`
    if (m[3] !== undefined) return `${base}.0.${Number(m[3])}`
    return `${base}.0`
  }
  m = MAIN_CARD_RE.exec(trimmed)
  if (m?.[1]) {
    return m[2] ? `${m[1].padStart(2, '0')}.${Number(m[2])}` : m[1].padStart(2, '0')
  }
  return trimmed
}

function normalizeCardId(raw: string): string {
  const trimmed = raw.trim()
  const lm = LESSON_ID_RE.exec(trimmed)
  if (lm?.[1]) {
    return `第 ${normalizeCardToken(lm[1])} 课`
  }
  const cleaned = trimmed.replace(/^卡\s*/, '')
  const m = PLAN_CARD_RE.exec(cleaned)
  if (!m?.[1]) return trimmed
  return `卡 ${normalizeCardToken(m[1])}`
}

export function extractCardTokenFromId(cardId: string): string | null {
  const trimmed = cardId.trim()
  const lm = LESSON_ID_RE.exec(trimmed)
  if (lm?.[1]) return normalizeCardToken(lm[1])
  const cleaned = trimmed.replace(/^卡\s*/, '')
  const m = PLAN_CARD_RE.exec(cleaned)
  return m?.[1] ? normalizeCardToken(m[1]) : null
}

function extractCardTokenFromFileName(fileName: string): string | null {
  const stem = fileName.replace(/\.md$/i, '')
  const lm = LESSON_FILE_RE.exec(stem)
  if (lm?.[1]) return normalizeCardToken(lm[1])
  const m = CARD_FILE_RE.exec(stem)
  return m?.[1] ? normalizeCardToken(m[1]) : null
}

function findArchivedFileForCard(cardId: string, archivedFiles: readonly string[]): string | undefined {
  const targetToken = extractCardTokenFromId(cardId)
  if (!targetToken) return undefined
  return archivedFiles.find((f) => extractCardTokenFromFileName(f) === targetToken)
}

export function parseRecapInfo(markdown: string): { skipped: Set<string>; takeaways: Map<string, string> } {
  const skipped = new Set<string>()
  const takeaways = new Map<string, string>()
  const lines = markdown.split(/\r?\n/)
  let inRecap = false
  let activeToken: string | null = null
  let activeLines: string[] = []

  const flushActive = () => {
    if (!activeToken) return
    const joined = activeLines
      .map((s) => s.replace(UNSAVED_TAG_RE, '').trim())
      .filter(Boolean)
      .join('；')
    if (joined) {
      takeaways.set(activeToken, joined)
    }
    activeToken = null
    activeLines = []
  }

  for (const line of lines) {
    const stripped = line.trim()
    if (!inRecap) {
      if (RECAP_HEADING_RE.test(stripped)) {
        inRecap = true
      }
      continue
    }
    if (/^##\s+\S/.test(stripped)) {
      break
    }
    if (!stripped || stripped.startsWith('（待')) {
      continue
    }
    const m = RECAP_ENTRY_LESSON_RE.exec(line) ?? RECAP_ENTRY_CARD_RE.exec(line)
    if (m?.[1]) {
      flushActive()
      const token = normalizeCardToken(m[1])
      activeToken = token
      if (stripped.includes('未落盘')) {
        skipped.add(token)
      }
      const colonIdx = stripped.indexOf('：') >= 0 ? stripped.indexOf('：') : stripped.indexOf(':')
      if (colonIdx >= 0) {
        const cleanNote = stripped.slice(colonIdx + 1).replace(UNSAVED_TAG_RE, '').trim()
        if (cleanNote) activeLines.push(cleanNote)
      }
      continue
    }
    if (activeToken && (/^\s{2,}/.test(line) || /^\t+/.test(line))) {
      const sub = stripped.replace(/^(?:[-*+]|\d+[.)])\s*/, '').trim()
      if (sub) {
        if (sub.includes('未落盘')) skipped.add(activeToken)
        activeLines.push(sub)
      }
    } else if (/^(?:[-*+]|\d+[.)])\s+/.test(stripped)) {
      flushActive()
    }
  }
  flushActive()
  return { skipped, takeaways }
}

const DONE_STATUS_RE = /已完成|已学完|已掌握|已结课|已归档/
const ACTIVE_STATUS_RE = /进行中|推演中|拆解中|学习中|讲解中|强化中/
const STANDARD_PENDING_RE = /^(?:待学|待讲|待开始|未学|未开始)?$/

export function parseBlueprintMarkdown(
  markdown: string,
  opts: {
    key: string
    notesDir?: string | undefined
    fallbackTopic: string
    archivedFiles: readonly string[]
    svgAssets: readonly string[]
    updatedAt: string
  },
): BlueprintView {
  const lines = markdown.split(/\r?\n/)
  let topicTitle = opts.fallbackTopic
  let material = ''
  let depthMode = ''
  let coreProblem = ''
  let probedSummary = ''
  const prerequisites: string[] = []
  let toyExampleRange = ''
  let toyExampleValues = ''
  const cards: BlueprintCardItem[] = []
  const { skipped: skippedTokens, takeaways } = parseRecapInfo(markdown)

  const h1 = lines.find((l) => l.startsWith('# '))
  if (h1) {
    const idx = h1.indexOf('：')
    const colonIdx = idx >= 0 ? idx : h1.indexOf(':')
    if (colonIdx >= 0) {
      topicTitle = h1.slice(colonIdx + 1).trim() || opts.fallbackTopic
    } else {
      const pipeIdx = h1.indexOf('｜') >= 0 ? h1.indexOf('｜') : h1.indexOf('|')
      const rawTitle = pipeIdx >= 0 ? h1.slice(pipeIdx + 1) : h1.replace(/^#\s*/, '')
      topicTitle = rawTitle.replace(/\s*[（(]\s*(?:进行中|已结课)\s*[）)]\s*$/, '').trim() || opts.fallbackTopic
    }
  }

  const snapshotBuckets = new Map<string, string[]>()
  let activeSnapshotKey: string | null = null

  for (const line of lines) {
    const trimmed = line.trim()
    if (/^##\s+/.test(trimmed) || trimmed.startsWith('|')) {
      activeSnapshotKey = null
    }
    if (trimmed.startsWith('>')) {
      activeSnapshotKey = null
      const matMatch = /\*\*(?:学习材料|材料出处)\*\*[：:]\s*([^｜|]+)/.exec(trimmed)
      if (matMatch?.[1]) material = matMatch[1].trim()
      const depthMatch = /\*\*默认深度\*\*[：:]\s*(.+)$/.exec(trimmed)
      if (depthMatch?.[1]) depthMode = depthMatch[1].trim()
    } else if (/^-\s*\*\*(?:仓库绝对路径|学习材料|材料出处)\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      if (!material) {
        material = trimmed.replace(/^-\s*\*\*(?:仓库绝对路径|学习材料|材料出处)\*\*[：:]\s*/, '').trim()
      }
    } else if (/^-\s*\*\*(?:核心问题|学习目标)\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      if (!coreProblem) {
        coreProblem = trimmed.replace(/^-\s*\*\*(?:核心问题|学习目标)\*\*[：:]\s*/, '').trim()
      }
    } else if (/^-\s*\*\*摸底学情(?:与待补盲区)?\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      probedSummary = trimmed.replace(/^-\s*\*\*摸底学情(?:与待补盲区)?\*\*[：:]\s*/, '').trim()
    } else if (/^-\s*\*\*(已验实底座|曾卡壳与打通桥梁|待补前置缺口)\*\*[：:]/.test(trimmed)) {
      const sm = /^-\s*\*\*(已验实底座|曾卡壳与打通桥梁|待补前置缺口)\*\*[：:]\s*(.*)$/.exec(trimmed)
      if (sm?.[1]) {
        activeSnapshotKey = sm[1]
        if (!snapshotBuckets.has(activeSnapshotKey)) {
          snapshotBuckets.set(activeSnapshotKey, [])
        }
        const inlineVal = (sm[2] ?? '').trim()
        if (inlineVal && inlineVal !== '无' && inlineVal !== '暂无') {
          snapshotBuckets.get(activeSnapshotKey)!.push(inlineVal)
        }
      }
    } else if (activeSnapshotKey && (/^\s{2,}/.test(line) || /^\t+/.test(line)) && trimmed) {
      const subItem = trimmed.replace(/^(?:[-*+]|\d+[.)])\s*/, '').trim()
      if (subItem && subItem !== '无' && subItem !== '暂无') {
        snapshotBuckets.get(activeSnapshotKey)?.push(subItem)
      }
    } else if (/^-\s*\*\*先直接拿来用的前提\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      const rest = trimmed.replace(/^-\s*\*\*先直接拿来用的前提\*\*[：:]\s*/, '').trim()
      if (rest) prerequisites.push(rest)
    } else if (/^-\s*\*\*最小输入与范围设定\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      toyExampleRange = trimmed.replace(/^-\s*\*\*最小输入与范围设定\*\*[：:]\s*/, '').trim()
    } else if (/^-\s*\*\*(?:固定)?代入的具体数值\*\*[：:]/.test(trimmed)) {
      activeSnapshotKey = null
      toyExampleValues = trimmed.replace(/^-\s*\*\*(?:固定)?代入的具体数值\*\*[：:]\s*/, '').trim()
    } else if (trimmed.startsWith('|') && !trimmed.includes('---') && !trimmed.includes('卡片主题') && !trimmed.includes('主题与解决的问题')) {
      const cols = trimmed
        .split('|')
        .map((c) => c.trim())
        .filter((_, idx, arr) => idx > 0 && idx < arr.length - 1)
      if (cols.length >= 3 && cols[0] && /\d+/.test(cols[0])) {
        const id = normalizeCardId(cols[0])
        const rawTitle = cols[1] ?? ''
        const summary = cols[2] ?? ''
        const statusCell = cols.length >= 4 ? (cols[3] ?? '').trim() : ''
        const isDoneCol = DONE_STATUS_RE.test(statusCell)
        const isActiveCol = ACTIVE_STATUS_RE.test(statusCell)
        const isCore = /核心/.test(rawTitle)
        const totalCardArchived = opts.archivedFiles.find((f) => f.startsWith('01_全篇脉络总卡'))
        const matchedFile = findArchivedFileForCard(id, opts.archivedFiles)
        const token = extractCardTokenFromId(id)
        const isSkipped = token !== null && skippedTokens.has(token)
        const takeaway = token !== null ? takeaways.get(token) : undefined
        const resolvedArchive = matchedFile ?? totalCardArchived
        const resolvedStatus: CardStatus =
          resolvedArchive || isSkipped || isDoneCol ? 'done' : isActiveCol ? 'active' : 'pending'
        const preserveCustomText =
          statusCell &&
          !DONE_STATUS_RE.test(statusCell) &&
          !STANDARD_PENDING_RE.test(statusCell) &&
          statusCell !== '进行中' &&
          statusCell !== '推演中'
            ? statusCell
            : undefined
        cards.push({
          id,
          title: rawTitle,
          summary,
          isCore,
          status: resolvedStatus,
          ...(preserveCustomText ? { statusText: preserveCustomText } : {}),
          ...(takeaway ? { takeaway } : {}),
          ...(resolvedArchive ? { archivedName: resolvedArchive } : {}),
        })
      }
    } else if (trimmed) {
      activeSnapshotKey = null
    }
  }

  if (!probedSummary && snapshotBuckets.size > 0) {
    const parts: string[] = []
    for (const [k, items] of snapshotBuckets.entries()) {
      if (items.length > 0) {
        parts.push(`${k}：${items.join('；')}`)
      }
    }
    probedSummary = parts.join(' ｜ ')
  }

  let currentCardId: string | null = null
  const explicitActiveIdx = cards.findIndex((c) => c.status === 'active')
  if (explicitActiveIdx >= 0) {
    currentCardId = cards[explicitActiveIdx]!.id
  } else if (cards.some((c) => c.status === 'done')) {
    // 仅当已有已完成课次时才将下一待学课作为当前焦点（避免 1.1 计划待确认期未开讲即强标“推演中”）
    const firstPendingIdx = cards.findIndex((c) => c.status === 'pending')
    if (firstPendingIdx >= 0) {
      const active = cards[firstPendingIdx]!
      currentCardId = active.id
      cards[firstPendingIdx] = { ...active, status: 'active' }
    }
  }

  return {
    key: opts.key,
    source: 'workspace',
    ...(opts.notesDir ? { notesDir: opts.notesDir } : {}),
    topicTitle,
    material,
    depthMode,
    coreProblem,
    probedSummary,
    prerequisites,
    toyExampleRange,
    toyExampleValues,
    currentCardId,
    cards,
    svgAssets: opts.svgAssets,
    updatedAt: opts.updatedAt,
  }
}

export class BlueprintStore {
  private readonly sessions = new Map<string, SessionBlueprintState>()
  private readonly sessionCwdMap = new Map<string, string>()
  private readonly customNotesDirs = new Set<string>()

  recordSessionCwd(sessionId: string, cwd: string): void {
    if (sessionId && cwd) {
      this.sessionCwdMap.set(sessionId, cwd)
    }
  }

  getSessionCwd(sessionId: string): string | undefined {
    return this.sessionCwdMap.get(sessionId)
  }

  syncSessionBlueprint(input: SyncBlueprintInput): BlueprintView {
    const prev = this.sessions.get(input.sessionId)
    const inputNotesDir = normalizeNotesDirInput(input.notesDir)
    const cleanTitle = input.topicTitle.trim()

    // 严格课题身份隔离：同一 sessionId 切换到新课题或不同 notesDir 时清空旧课题缓存，绝不跨课题继承
    const isSameTopic = Boolean(
      prev &&
        (inputNotesDir && prev.notesDir
          ? inputNotesDir === prev.notesDir
          : !inputNotesDir && !prev.notesDir && cleanTitle === prev.view.topicTitle),
    )
    const existing = isSameTopic ? prev : undefined

    const svgMap = existing?.svgMap ?? new Map<string, string>()
    const cardMarkdownMap = existing?.cardMarkdownMap ?? new Map<string, { title: string; markdown: string }>()
    const activeId = input.currentCardId ? normalizeCardId(input.currentCardId) : null
    const cleanNotesDir = inputNotesDir ?? existing?.notesDir
    if (cleanNotesDir) {
      this.customNotesDirs.add(cleanNotesDir)
    }

    const prevCardMap = new Map(existing?.view.cards.map((item) => [item.id, item]) ?? [])
    const cards: BlueprintCardItem[] = input.cards.map((c) => {
      const normId = normalizeCardId(c.id)
      const prevCard = prevCardMap.get(normId)
      const status: CardStatus =
        c.status ?? (activeId && normId === activeId ? 'active' : 'pending')
      const safeArchived =
        c.archivedName && isSafeSingleSegment(c.archivedName) && c.archivedName.toLowerCase().endsWith('.md')
          ? c.archivedName
          : undefined
      const cleanTakeaway = c.takeaway?.trim() || prevCard?.takeaway
      const cleanStatusText = c.statusText?.trim()
      return {
        id: normId,
        title: c.title,
        summary: c.summary,
        isCore: Boolean(c.isCore) || /核心/.test(c.title),
        status,
        ...(cleanStatusText ? { statusText: cleanStatusText } : {}),
        ...(c.probeStatus ? { probeStatus: c.probeStatus } : {}),
        ...(c.probeReason ? { probeReason: c.probeReason } : {}),
        ...(cleanTakeaway ? { takeaway: cleanTakeaway } : {}),
        ...(safeArchived ? { archivedName: safeArchived } : {}),
      }
    })

    const view: BlueprintView = {
      key: `session:${input.sessionId}`,
      source: 'session',
      ...(cleanNotesDir ? { notesDir: cleanNotesDir } : {}),
      topicTitle: cleanTitle,
      material: input.material?.trim() ?? existing?.view.material ?? '',
      depthMode: input.depthMode?.trim() ?? existing?.view.depthMode ?? '',
      coreProblem: input.coreProblem.trim(),
      probedSummary: input.probedSummary?.trim() ?? existing?.view.probedSummary ?? '',
      prerequisites: input.prerequisites ?? existing?.view.prerequisites ?? [],
      toyExampleRange: input.toyExampleRange?.trim() ?? '',
      toyExampleValues: input.toyExampleValues?.trim() ?? '',
      currentCardId: activeId,
      cards,
      svgAssets: [...svgMap.keys()],
      updatedAt: new Date().toISOString(),
    }

    if (!this.sessions.has(input.sessionId) && this.sessions.size >= MAX_SESSIONS) {
      const oldestKey = this.sessions.keys().next().value
      if (typeof oldestKey === 'string') this.sessions.delete(oldestKey)
    }
    this.sessions.set(input.sessionId, {
      view,
      ...(cleanNotesDir ? { notesDir: cleanNotesDir } : {}),
      svgMap,
      cardMarkdownMap,
    })
    return view
  }

  recordSessionSvg(sessionId: string, assetName: string, svgContent: string): void {
    if (!sessionId || !isSafeSingleSegment(assetName)) return
    const entry = this.sessions.get(sessionId)
    if (!entry) {
      this.sessions.set(sessionId, {
        view: {
          key: `session:${sessionId}`,
          source: 'session',
          topicTitle: '当前会话伴学配图',
          material: '',
          depthMode: '',
          coreProblem: '',
          probedSummary: '',
          prerequisites: [],
          toyExampleRange: '',
          toyExampleValues: '',
          currentCardId: null,
          cards: [],
          svgAssets: [assetName],
          updatedAt: new Date().toISOString(),
        },
        svgMap: new Map([[assetName, svgContent]]),
        cardMarkdownMap: new Map(),
      })
      return
    }
    entry.svgMap.set(assetName, svgContent)
    entry.view = {
      ...entry.view,
      svgAssets: [...entry.svgMap.keys()],
      updatedAt: new Date().toISOString(),
    }
  }

  async enrichSessionViewFromDisk(
    view: BlueprintView,
    notesDir: string,
    cwd: string,
  ): Promise<BlueprintView> {
    const safe = resolveSafeRelativeDir(cwd, notesDir)
    if (!safe || !(await isSafeWorkspaceRealpath(cwd, safe.absDir))) return view
    try {
      const dirFiles = await fs.readdir(safe.absDir)
      const archivedFiles = dirFiles.filter(
        (f) => f.endsWith('.md') && f !== '00_伴学脉络蓝图.md' && isSafeSingleSegment(f),
      )
      let diskSvgs: string[] = []
      const assetsDir = path.join(safe.absDir, 'assets')
      if (await isSafeWorkspaceRealpath(cwd, assetsDir)) {
        try {
          const assetFiles = await fs.readdir(assetsDir)
          diskSvgs = assetFiles.filter((f) => f.toLowerCase().endsWith('.svg') && isSafeSingleSegment(f))
        } catch {
          diskSvgs = []
        }
      }
      const totalCardArchived = archivedFiles.find((f) => f.startsWith('01_全篇脉络总卡'))
      let diskProbedSummary = ''
      let diskTakeaways = new Map<string, string>()
      const bpPath = path.join(safe.absDir, '00_伴学脉络蓝图.md')
      if (await isSafeWorkspaceRealpath(cwd, bpPath)) {
        try {
          const rawBp = await fs.readFile(bpPath, 'utf-8')
          const parsedBp = parseBlueprintMarkdown(rawBp, {
            key: view.key,
            notesDir: safe.relPosix,
            fallbackTopic: view.topicTitle,
            archivedFiles,
            svgAssets: diskSvgs,
            updatedAt: view.updatedAt,
          })
          diskProbedSummary = parsedBp.probedSummary
          diskTakeaways = parseRecapInfo(rawBp).takeaways
        } catch {
          // Ignore missing blueprint file during early session sync
        }
      }
      const cards = view.cards.map((c) => {
        const token = extractCardTokenFromId(c.id)
        const diskNote = token !== null ? diskTakeaways.get(token) : undefined
        const matchedFile = c.archivedName ?? findArchivedFileForCard(c.id, archivedFiles)
        const resolved = matchedFile ?? (c.status === 'done' ? totalCardArchived : undefined)
        return {
          ...c,
          ...(!c.takeaway && diskNote ? { takeaway: diskNote } : {}),
          ...(resolved ? { archivedName: resolved } : {}),
        }
      })
      const mergedSvgs = [...new Set([...view.svgAssets, ...diskSvgs])]
      return {
        ...view,
        notesDir: safe.relPosix,
        probedSummary: view.probedSummary || diskProbedSummary,
        cards,
        svgAssets: mergedSvgs,
      }
    } catch {
      return view
    }
  }

  async listBlueprints(opts: { sessionId?: string | undefined; cwd?: string | undefined }): Promise<BlueprintView[]> {
    const result: BlueprintView[] = []
    const resolvedCwd = opts.cwd ?? (opts.sessionId ? this.sessionCwdMap.get(opts.sessionId) : undefined)

    if (opts.sessionId) {
      const mem = this.sessions.get(opts.sessionId)
      if (mem) {
        result.push(
          mem.notesDir && resolvedCwd
            ? await this.enrichSessionViewFromDisk(mem.view, mem.notesDir, resolvedCwd)
            : mem.view,
        )
      }
    }

    if (resolvedCwd) {
      const wsViews = await this.scanWorkspaceBlueprints(resolvedCwd)
      result.push(...wsViews)
    }

    return result
  }

  private resolveWorkspaceTopicDir(key: string, cwd: string): { absDir: string; relPosix: string } | null {
    if (!key.startsWith('ws:')) return null
    const sub = key.slice(3)
    const parts = sub.split('/')
    if (
      parts.length === 2 &&
      parts[0] &&
      parts[1] &&
      (DEFAULT_WORKSPACE_ROOTS as readonly string[]).includes(parts[0]) &&
      isSafeSingleSegment(parts[1])
    ) {
      return resolveSafeRelativeDir(cwd, `${parts[0]}/${parts[1]}`)
    }
    if (this.customNotesDirs.has(sub)) {
      return resolveSafeRelativeDir(cwd, sub)
    }
    if (isSafeSingleSegment(sub)) {
      const studyDir = path.join(cwd, '学习伴学', sub)
      if (fsSync.existsSync(path.join(studyDir, '00_伴学脉络蓝图.md'))) {
        return resolveSafeRelativeDir(cwd, `学习伴学/${sub}`)
      }
      const legacyDir = path.join(cwd, '学习笔记', sub)
      if (fsSync.existsSync(path.join(legacyDir, '00_伴学脉络蓝图.md'))) {
        return resolveSafeRelativeDir(cwd, `学习笔记/${sub}`)
      }
    }
    return null
  }

  private async readBlueprintAtDir(
    cwd: string,
    topicDir: string,
    relPosix: string,
    key: string,
    fallbackTopic: string,
  ): Promise<BlueprintView | null> {
    if (!(await isSafeWorkspaceRealpath(cwd, topicDir))) return null
    const bpFile = path.join(topicDir, '00_伴学脉络蓝图.md')
    if (!(await isSafeWorkspaceRealpath(cwd, bpFile))) return null
    try {
      const [rawBp, stat, dirFiles] = await Promise.all([
        fs.readFile(bpFile, 'utf-8'),
        fs.stat(bpFile),
        fs.readdir(topicDir),
      ])
      const archivedFiles = dirFiles.filter(
        (f) => f.endsWith('.md') && f !== '00_伴学脉络蓝图.md' && isSafeSingleSegment(f),
      )
      let svgAssets: string[] = []
      const assetsDir = path.join(topicDir, 'assets')
      if (await isSafeWorkspaceRealpath(cwd, assetsDir)) {
        try {
          const assetFiles = await fs.readdir(assetsDir)
          svgAssets = assetFiles.filter((f) => f.toLowerCase().endsWith('.svg') && isSafeSingleSegment(f))
        } catch {
          svgAssets = []
        }
      }
      return parseBlueprintMarkdown(rawBp, {
        key,
        notesDir: relPosix,
        fallbackTopic,
        archivedFiles,
        svgAssets,
        updatedAt: stat.mtime.toISOString(),
      })
    } catch {
      return null
    }
  }

  private async scanWorkspaceBlueprints(cwd: string): Promise<BlueprintView[]> {
    const views: BlueprintView[] = []
    const scannedDirs = new Set<string>()
    for (const rootName of DEFAULT_WORKSPACE_ROOTS) {
      const notesRoot = path.join(cwd, rootName)
      if (!(await isSafeWorkspaceRealpath(cwd, notesRoot))) continue
      try {
        const entries = await fs.readdir(notesRoot, { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isDirectory() || entry.isSymbolicLink() || !isSafeSingleSegment(entry.name)) continue
          const topicDir = path.join(notesRoot, entry.name)
          const absResolved = path.resolve(topicDir)
          if (scannedDirs.has(absResolved)) continue
          scannedDirs.add(absResolved)
          const relPosix = `${rootName}/${entry.name}`
          const view = await this.readBlueprintAtDir(cwd, topicDir, relPosix, `ws:${relPosix}`, entry.name)
          if (view) views.push(view)
        }
      } catch {
        // Directory does not exist yet
      }
    }
    for (const relDir of this.customNotesDirs) {
      const safe = resolveSafeRelativeDir(cwd, relDir)
      if (!safe) continue
      const absResolved = path.resolve(safe.absDir)
      if (scannedDirs.has(absResolved)) continue
      scannedDirs.add(absResolved)
      const view = await this.readBlueprintAtDir(
        cwd,
        safe.absDir,
        safe.relPosix,
        `ws:${safe.relPosix}`,
        path.basename(safe.absDir),
      )
      if (view) views.push(view)
    }
    return views.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  async readArchivedCard(opts: {
    key: string
    archivedName: string
    cwd?: string | undefined
    sessionId?: string | undefined
  }): Promise<CardDetailView | null> {
    if (!isSafeSingleSegment(opts.archivedName) || !opts.archivedName.toLowerCase().endsWith('.md')) return null

    const resolvedCwd = opts.cwd ?? (opts.sessionId ? this.sessionCwdMap.get(opts.sessionId) : undefined)
    if (!resolvedCwd) return null

    let topicDir: string | null = null
    if (opts.key.startsWith('session:')) {
      const sid = opts.key.slice('session:'.length)
      const notesDir = this.sessions.get(sid)?.notesDir
      topicDir = notesDir ? resolveSafeRelativeDir(resolvedCwd, notesDir)?.absDir ?? null : null
    } else if (opts.key.startsWith('ws:')) {
      topicDir = this.resolveWorkspaceTopicDir(opts.key, resolvedCwd)?.absDir ?? null
    }
    if (!topicDir || !(await isSafeWorkspaceRealpath(resolvedCwd, topicDir))) return null

    const cardPath = path.join(topicDir, opts.archivedName)
    if (!(await isSafeWorkspaceRealpath(resolvedCwd, cardPath))) return null
    try {
      const md = await fs.readFile(cardPath, 'utf-8')
      const h1 = md.split(/\r?\n/).find((l) => l.startsWith('# '))
      const svgRefs = extractSvgRefs(md)
      const bitmapRefs = extractBitmapImageRefs(md)
      const inlineSvgs: Record<string, string> = {}
      const inlineImages: Record<string, string> = {}
      await Promise.all([
        ...svgRefs.map(async (svgName) => {
          const svgPath = path.join(topicDir, 'assets', svgName)
          if (!(await isSafeWorkspaceRealpath(resolvedCwd, svgPath))) return
          try {
            inlineSvgs[svgName] = await fs.readFile(svgPath, 'utf-8')
          } catch {
            // Skip missing SVG on disk; card text remains readable
          }
        }),
        ...bitmapRefs.map(async (imgName) => {
          const mime = IMAGE_MIME_MAP[path.extname(imgName).toLowerCase()]
          if (!mime) return
          const imgPath = path.join(topicDir, 'assets', imgName)
          if (!(await isSafeWorkspaceRealpath(resolvedCwd, imgPath))) return
          try {
            const buf = await fs.readFile(imgPath)
            inlineImages[imgName] = `data:${mime};base64,${buf.toString('base64')}`
          } catch {
            // Skip missing image on disk; card text remains readable
          }
        }),
      ])
      return {
        cardId: opts.archivedName.replace(/\.md$/i, ''),
        title: h1 ? h1.replace(/^#\s*/, '').trim() : opts.archivedName,
        markdown: md,
        svgRefs,
        ...(Object.keys(inlineSvgs).length > 0 ? { inlineSvgs } : {}),
        ...(Object.keys(inlineImages).length > 0 ? { inlineImages } : {}),
      }
    } catch {
      return null
    }
  }

  async readSvgAsset(opts: {
    key: string
    assetName: string
    cwd?: string | undefined
    sessionId?: string | undefined
  }): Promise<string | null> {
    if (!isSafeSingleSegment(opts.assetName) || !opts.assetName.toLowerCase().endsWith('.svg')) {
      return null
    }
    const resolvedCwd = opts.cwd ?? (opts.sessionId ? this.sessionCwdMap.get(opts.sessionId) : undefined)
    if (opts.key.startsWith('session:')) {
      const sid = opts.key.slice('session:'.length)
      const entry = this.sessions.get(sid)
      const memSvg = entry?.svgMap.get(opts.assetName)
      if (memSvg) return memSvg
      if (entry?.notesDir && resolvedCwd) {
        const safe = resolveSafeRelativeDir(resolvedCwd, entry.notesDir)
        if (safe) {
          const svgPath = path.join(safe.absDir, 'assets', opts.assetName)
          if (await isSafeWorkspaceRealpath(resolvedCwd, svgPath)) {
            try {
              return await fs.readFile(svgPath, 'utf-8')
            } catch {
              return null
            }
          }
        }
      }
      const tmpPlotPath = path.join(DSH_PLOT_TMP_DIR, opts.assetName)
      try {
        const st = await fs.lstat(tmpPlotPath)
        if (st.isFile() && !st.isSymbolicLink()) {
          return await fs.readFile(tmpPlotPath, 'utf-8')
        }
      } catch {
        // Temporary plot absent or already cleaned up
      }
      return null
    }
    if (opts.key.startsWith('ws:')) {
      if (!resolvedCwd) return null
      const topicDir = this.resolveWorkspaceTopicDir(opts.key, resolvedCwd)?.absDir ?? null
      if (!topicDir) return null
      const svgPath = path.join(topicDir, 'assets', opts.assetName)
      if (!(await isSafeWorkspaceRealpath(resolvedCwd, svgPath))) return null
      try {
        return await fs.readFile(svgPath, 'utf-8')
      } catch {
        return null
      }
    }
    return null
  }
}
