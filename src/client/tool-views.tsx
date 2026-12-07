import { useEffect, useState, type ReactNode } from 'react'
import type { StudyPlotPresentationMeta, StudySyncPresentationMeta } from '../contract.js'
import { fetchSvgPreview } from './api.js'
import { notifyStudyRefresh } from './refresh-bus.js'
import { svgToSafeDataUrl } from './sanitize-svg.js'
import { SvgLightbox } from './svg-lightbox.js'
import { useCurrentSessionId } from './use-session.js'

interface ToolBlockLike {
  readonly argsRaw?: unknown
  readonly isError?: boolean | undefined
  readonly content?: ReadonlyArray<{ readonly type?: string; readonly text?: string }> | undefined
  readonly meta?: Readonly<Record<string, unknown>> | undefined
}

export interface StudyToolViewProps {
  readonly phase?: string | undefined
  readonly sessionId?: string | undefined
  readonly uiSession?: unknown
  readonly block?: ToolBlockLike | undefined
  readonly onOpenStudyTab?: (() => void) | undefined
}

function formatByteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  return `${(bytes / 1024).toFixed(1)} KB`
}

function extractFallbackText(block?: ToolBlockLike): string {
  if (!block?.content || !Array.isArray(block.content)) return ''
  return block.content
    .filter((item) => item?.type === 'text' && typeof item.text === 'string')
    .map((item) => item.text!)
    .join('\n')
    .trim()
}

function parsePlotMeta(raw: unknown): StudyPlotPresentationMeta | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (m.version !== 1 || typeof m.assetName !== 'string' || !m.assetName) return null
  return {
    version: 1,
    assetName: m.assetName,
    caption: typeof m.caption === 'string' && m.caption ? m.caption : '伴学矢量配图',
    path: typeof m.path === 'string' ? m.path : '',
    bytes: typeof m.bytes === 'number' ? m.bytes : 0,
    warnings: Array.isArray(m.warnings) ? m.warnings.map(String) : [],
  }
}

function parseSyncMeta(raw: unknown): StudySyncPresentationMeta | null {
  if (!raw || typeof raw !== 'object') return null
  const m = raw as Record<string, unknown>
  if (m.version !== 1 || typeof m.topicTitle !== 'string') return null
  return {
    version: 1,
    topicTitle: m.topicTitle || '伴学课题',
    syncedCards: typeof m.syncedCards === 'number' ? m.syncedCards : 0,
    activeCard: typeof m.activeCard === 'string' ? m.activeCard : '',
    warnings: Array.isArray(m.warnings) ? m.warnings.map(String) : [],
  }
}

export function isToolCallPending(props: StudyToolViewProps): boolean {
  return (
    props.phase === 'preparing' ||
    props.phase === 'start' ||
    typeof props.block?.argsRaw === 'string'
  )
}

export function StudyPlotToolView(props: StudyToolViewProps): ReactNode {
  const activeSid = useCurrentSessionId(props.uiSession)
  const resolvedSid = props.sessionId || activeSid
  const pending = isToolCallPending(props)
  const isError = Boolean(props.block?.isError)
  const meta = parsePlotMeta(props.block?.meta?.dshStudyPlot)

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [loadingZoom, setLoadingZoom] = useState<boolean>(false)
  const [zoomError, setZoomError] = useState<string | null>(null)
  const [showWarnings, setShowWarnings] = useState<boolean>(false)

  useEffect(() => {
    if (!pending && !isError && meta) {
      notifyStudyRefresh(resolvedSid)
    }
  }, [pending, isError, meta?.assetName, resolvedSid])

  if (pending) {
    return (
      <div className="dsh-study-toolview dsh-study-toolview-muted" role="status">
        <span>正在运行 Python 科学绘图与防撞体检…</span>
      </div>
    )
  }

  const fallback = extractFallbackText(props.block)
  if (isError) {
    return (
      <div className="dsh-study-toolview dsh-study-toolview-error" role="alert">
        <span>{fallback || '科学配图生成未通过，等待修正重试。'}</span>
      </div>
    )
  }

  if (!meta) {
    return (
      <div className="dsh-study-toolview">
        <span>{fallback || '科学配图已生成。'}</span>
      </div>
    )
  }

  const sizeLabel = formatByteSize(meta.bytes)
  const handleZoom = async () => {
    if (loadingZoom) return
    setLoadingZoom(true)
    setZoomError(null)
    try {
      const sid = resolvedSid || 'default'
      const res = await fetchSvgPreview({
        key: `session:${sid}`,
        name: meta.assetName,
        sessionId: sid,
      })
      const safeUrl = svgToSafeDataUrl(res.svg)
      if (!safeUrl) {
        setZoomError('配图内容为空或已清理')
      } else {
        setLightboxUrl(safeUrl)
      }
    } catch (err) {
      setZoomError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoadingZoom(false)
    }
  }

  return (
    <div className="dsh-study-toolview">
      <div className="dsh-study-toolview-row">
        <span className="dsh-study-toolview-main">
          <strong>科学配图：</strong>
          {meta.caption}
          {sizeLabel ? <span className="dsh-study-toolview-sub">（{sizeLabel}）</span> : null}
        </span>
        <div className="dsh-study-toolview-actions">
          {meta.warnings.length > 0 ? (
            <button
              type="button"
              className="dsh-study-badge dsh-study-badge-core dsh-study-badge-btn"
              onClick={() => setShowWarnings((v) => !v)}
            >
              自检提醒 {meta.warnings.length}
            </button>
          ) : null}
          <button
            type="button"
            className="dsh-study-btn"
            disabled={loadingZoom}
            onClick={() => void handleZoom()}
          >
            {loadingZoom ? '读取中…' : '放大查看'}
          </button>
        </div>
      </div>
      {zoomError ? <div className="dsh-study-toolview-warn">{zoomError}</div> : null}
      {showWarnings && meta.warnings.length > 0 ? (
        <ul className="dsh-study-toolview-list">
          {meta.warnings.map((w, idx) => (
            <li key={`pw-${idx}`}>{w}</li>
          ))}
        </ul>
      ) : null}
      {lightboxUrl ? (
        <SvgLightbox
          title={meta.caption}
          src={lightboxUrl}
          onClose={() => setLightboxUrl(null)}
        />
      ) : null}
    </div>
  )
}

export function StudySyncToolView(props: StudyToolViewProps): ReactNode {
  const activeSid = useCurrentSessionId(props.uiSession)
  const resolvedSid = props.sessionId || activeSid
  const pending = isToolCallPending(props)
  const isError = Boolean(props.block?.isError)
  const meta = parseSyncMeta(props.block?.meta?.dshStudySync)
  const [showWarnings, setShowWarnings] = useState<boolean>(false)

  useEffect(() => {
    if (!pending && !isError && meta) {
      notifyStudyRefresh(resolvedSid)
    }
  }, [pending, isError, meta?.topicTitle, meta?.activeCard, meta?.syncedCards, resolvedSid])

  if (pending) {
    return (
      <div className="dsh-study-toolview dsh-study-toolview-muted" role="status">
        <span>正在同步伴学脉络抽屉…</span>
      </div>
    )
  }

  const fallback = extractFallbackText(props.block)
  if (isError) {
    return (
      <div className="dsh-study-toolview dsh-study-toolview-error" role="alert">
        <span>{fallback || '伴学脉络同步失败。'}</span>
      </div>
    )
  }

  if (!meta) {
    return (
      <div className="dsh-study-toolview">
        <span>{fallback || '伴学脉络已同步。'}</span>
      </div>
    )
  }

  return (
    <div className="dsh-study-toolview">
      <div className="dsh-study-toolview-row">
        <span className="dsh-study-toolview-main">
          <strong>伴学脉络：</strong>
          {meta.topicTitle}
          {meta.activeCard ? (
            <span className="dsh-study-toolview-sub">
              {' '}
              · {meta.activeCard}（共 {meta.syncedCards} 课）
            </span>
          ) : null}
        </span>
        <div className="dsh-study-toolview-actions">
          {meta.warnings.length > 0 ? (
            <button
              type="button"
              className="dsh-study-badge dsh-study-badge-core dsh-study-badge-btn"
              onClick={() => setShowWarnings((v) => !v)}
            >
              归档提醒 {meta.warnings.length}
            </button>
          ) : null}
          {props.onOpenStudyTab ? (
            <button type="button" className="dsh-study-btn" onClick={props.onOpenStudyTab}>
              打开脉络栏
            </button>
          ) : null}
        </div>
      </div>
      {showWarnings && meta.warnings.length > 0 ? (
        <ul className="dsh-study-toolview-list">
          {meta.warnings.map((w, idx) => (
            <li key={`sw-${idx}`}>{w}</li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
