import type { ReactNode } from 'react'
import type { CardDetailView } from '../contract.js'
import { svgToSafeDataUrl } from './sanitize-svg.js'

const IMG_LINE_RE =
  /^!\[([^\]]*)\]\((?:<)?(?:assets\/|\.\/assets\/)([a-zA-Z0-9_\u4e00-\u9fa5.() -]+\.(?:svg|png|jpe?g|webp))(?:>)?\)\s*$/i
const FENCE_OPEN_RE = /^(`{3,}|~{3,})(.*)$/
const ORDERED_LI_RE = /^(\d+)[.)]\s+(.*)$/
const TABLE_SEP_CELL_RE = /^:?-{2,}:?$/

function splitTableRow(rawRow: string): string[] {
  let trimmed = rawRow.trim()
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1)
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1)
  return trimmed.split('|').map((c) => c.trim())
}

function isTableSeparatorRow(cells: readonly string[]): boolean {
  return cells.length > 0 && cells.every((c) => TABLE_SEP_CELL_RE.test(c))
}

function renderInlineSegments(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g
  let lastIdx = 0
  let match: RegExpExecArray | null
  let keyIdx = 0
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={`b-${keyIdx++}`}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={`c-${keyIdx++}`} className="dsh-study-inline-code">
          {token.slice(1, -1)}
        </code>,
      )
    }
    lastIdx = match.index + token.length
  }
  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx))
  }
  return parts
}

const SVG_IMG_STYLE = {
  width: '100%',
  height: 'auto',
  maxHeight: 260,
  display: 'block',
  margin: '0 auto',
} as const

export function CardPreview(props: {
  readonly detail: CardDetailView
  readonly onZoomImage?: ((title: string, src: string) => void) | undefined
}): ReactNode {
  const { detail, onZoomImage } = props
  const lines = detail.markdown.split(/\r?\n/)
  const blocks: ReactNode[] = []
  const renderedSvgs = new Set<string>()

  let fenceChar = ''
  let fenceLen = 0
  let fenceLang = ''
  let fenceLines: string[] = []
  let quoteLines: string[] = []
  let tableLines: string[] = []
  let keyIdx = 0

  const flushFence = () => {
    if (fenceLines.length === 0) {
      fenceChar = ''
      fenceLen = 0
      fenceLang = ''
      return
    }
    const isMermaid = fenceLang === 'mermaid'
    blocks.push(
      <div key={`code-wrap-${keyIdx++}`}>
        {isMermaid ? <div className="dsh-study-code-lang">Mermaid 源码</div> : null}
        <pre className="dsh-study-code-block">
          <code>{fenceLines.join('\n')}</code>
        </pre>
      </div>,
    )
    fenceLines = []
    fenceChar = ''
    fenceLen = 0
    fenceLang = ''
  }

  const flushQuote = () => {
    if (quoteLines.length === 0) return
    const nonEmpty = quoteLines.filter((l) => l.length > 0)
    if (nonEmpty.length > 0) {
      blocks.push(
        <blockquote key={`quote-${keyIdx++}`} className="dsh-study-md-quote">
          {nonEmpty.map((qLine, qIdx) => (
            <p key={`qp-${qIdx}`} className="dsh-study-md-p">
              {renderInlineSegments(qLine)}
            </p>
          ))}
        </blockquote>,
      )
    }
    quoteLines = []
  }

  const flushTable = () => {
    if (tableLines.length === 0) return
    const parsedRows = tableLines.map(splitTableRow)
    tableLines = []
    if (parsedRows.length >= 2 && isTableSeparatorRow(parsedRows[1]!)) {
      const headers = parsedRows[0]!
      const bodyRows = parsedRows.slice(2)
      blocks.push(
        <div key={`tbl-${keyIdx++}`} className="dsh-study-md-table-wrap">
          <table className="dsh-study-md-table">
            <thead>
              <tr>
                {headers.map((h, hIdx) => (
                  <th key={`th-${hIdx}`}>{renderInlineSegments(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bodyRows.map((r, rIdx) => (
                <tr key={`tr-${rIdx}`}>
                  {headers.map((_, cIdx) => (
                    <td key={`td-${cIdx}`}>{renderInlineSegments(r[cIdx] ?? '')}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      return
    }
    for (const rawRow of parsedRows) {
      blocks.push(
        <p key={`p-tbl-${keyIdx++}`} className="dsh-study-md-p">
          {renderInlineSegments(rawRow.join(' | '))}
        </p>,
      )
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim()
    if (fenceChar) {
      const closeRe = new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`)
      if (closeRe.test(trimmed)) {
        flushFence()
      } else {
        fenceLines.push(rawLine)
      }
      continue
    }

    const openMatch = FENCE_OPEN_RE.exec(trimmed)
    if (openMatch?.[1]) {
      flushQuote()
      flushTable()
      fenceChar = openMatch[1][0]!
      fenceLen = openMatch[1].length
      fenceLang = (openMatch[2] ?? '').trim().split(/\s+/)[0]?.toLowerCase() ?? ''
      continue
    }

    if (trimmed === '>' || trimmed.startsWith('> ')) {
      flushTable()
      quoteLines.push(trimmed === '>' ? '' : trimmed.slice(2).trim())
      continue
    }
    flushQuote()

    if (trimmed.startsWith('|') && trimmed.includes('|', 1)) {
      tableLines.push(trimmed)
      continue
    }
    flushTable()

    if (!trimmed) continue

    if (trimmed === '---' || trimmed === '***') {
      blocks.push(<hr key={`hr-${keyIdx++}`} className="dsh-study-md-hr" />)
      continue
    }

    const imgMatch = IMG_LINE_RE.exec(trimmed)
    if (imgMatch?.[2]) {
      const caption = imgMatch[1]?.trim() || imgMatch[2]
      const assetName = imgMatch[2].trim()
      const rawSvg = detail.inlineSvgs?.[assetName]
      const svgDataUrl = rawSvg ? svgToSafeDataUrl(rawSvg) : ''
      const imgDataUrl = detail.inlineImages?.[assetName]
      if (svgDataUrl) {
        renderedSvgs.add(assetName)
        blocks.push(
          <figure key={`fig-${keyIdx++}`} className="dsh-study-inline-figure">
            <div
              className={onZoomImage ? 'dsh-study-svg-box dsh-study-zoomable' : 'dsh-study-svg-box'}
              onClick={onZoomImage ? () => onZoomImage(caption, svgDataUrl) : undefined}
              title={onZoomImage ? '点击放大查看配图' : undefined}
            >
              <img src={svgDataUrl} alt={caption} style={SVG_IMG_STYLE} />
            </div>
            <figcaption className="dsh-study-figcaption">{caption}</figcaption>
          </figure>,
        )
      } else if (imgDataUrl) {
        blocks.push(
          <figure key={`fig-img-${keyIdx++}`} className="dsh-study-inline-figure">
            <img
              src={imgDataUrl}
              alt={caption}
              className={onZoomImage ? 'dsh-study-zoomable' : undefined}
              onClick={onZoomImage ? () => onZoomImage(caption, imgDataUrl) : undefined}
              title={onZoomImage ? '点击放大查看配图' : undefined}
              style={{ maxWidth: '100%', height: 'auto', display: 'block', margin: '0 auto', padding: 6, boxSizing: 'border-box', background: '#f8fafc', borderRadius: 6 }}
            />
            <figcaption className="dsh-study-figcaption">{caption}</figcaption>
          </figure>,
        )
      } else {
        blocks.push(
          <div key={`fig-miss-${keyIdx++}`} className="dsh-study-md-muted">
            [配图：{caption}（{assetName}）]
          </div>,
        )
      }
      continue
    }

    const orderedMatch = ORDERED_LI_RE.exec(trimmed)
    if (trimmed.startsWith('### ')) {
      blocks.push(
        <div key={`h3-${keyIdx++}`} className="dsh-study-md-h3">
          {renderInlineSegments(trimmed.slice(4))}
        </div>,
      )
    } else if (trimmed.startsWith('## ')) {
      blocks.push(
        <div key={`h2-${keyIdx++}`} className="dsh-study-md-h2">
          {renderInlineSegments(trimmed.slice(3))}
        </div>,
      )
    } else if (trimmed.startsWith('# ')) {
      blocks.push(
        <div key={`h1-${keyIdx++}`} className="dsh-study-md-h1">
          {renderInlineSegments(trimmed.slice(2))}
        </div>,
      )
    } else if (/^[-*+]\s+/.test(trimmed)) {
      blocks.push(
        <div key={`li-${keyIdx++}`} className="dsh-study-md-li">
          <span className="dsh-study-md-bullet">•</span>
          <span>{renderInlineSegments(trimmed.replace(/^[-*+]\s+/, ''))}</span>
        </div>,
      )
    } else if (orderedMatch?.[1] && orderedMatch[2] !== undefined) {
      blocks.push(
        <div key={`oli-${keyIdx++}`} className="dsh-study-md-li">
          <span className="dsh-study-md-bullet">{orderedMatch[1]}.</span>
          <span>{renderInlineSegments(orderedMatch[2])}</span>
        </div>,
      )
    } else {
      blocks.push(
        <p key={`p-${keyIdx++}`} className="dsh-study-md-p">
          {renderInlineSegments(trimmed)}
        </p>,
      )
    }
  }
  if (fenceChar) flushFence()
  flushQuote()
  flushTable()

  for (const svgName of detail.svgRefs) {
    if (renderedSvgs.has(svgName)) continue
    const rawSvg = detail.inlineSvgs?.[svgName]
    const svgDataUrl = rawSvg ? svgToSafeDataUrl(rawSvg) : ''
    if (svgDataUrl) {
      blocks.push(
        <figure key={`extra-fig-${keyIdx++}`} className="dsh-study-inline-figure">
          <div
            className={onZoomImage ? 'dsh-study-svg-box dsh-study-zoomable' : 'dsh-study-svg-box'}
            onClick={onZoomImage ? () => onZoomImage(svgName, svgDataUrl) : undefined}
            title={onZoomImage ? '点击放大查看配图' : undefined}
          >
            <img src={svgDataUrl} alt={svgName} style={SVG_IMG_STYLE} />
          </div>
          <figcaption className="dsh-study-figcaption">{svgName}</figcaption>
        </figure>,
      )
    }
  }

  return <div className="dsh-study-md-preview">{blocks}</div>
}
