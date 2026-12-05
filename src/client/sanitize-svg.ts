const FORBIDDEN_TAGS = new Set([
  'script',
  'foreignobject',
  'iframe',
  'object',
  'embed',
  'link',
  'meta',
])

function encodeUtf8Base64(text: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(text, 'utf-8').toString('base64')
  }
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary)
}

function cleanRawSvgMarkup(rawSvg: string): string {
  const trimmed = rawSvg.trim()
  if (!trimmed) return ''

  if (typeof DOMParser !== 'undefined') {
    const parser = new DOMParser()
    const doc = parser.parseFromString(trimmed, 'image/svg+xml')
    if (doc.querySelector('parsererror')) {
      return ''
    }
    const svgEl = doc.documentElement
    if (!svgEl || svgEl.tagName.toLowerCase() !== 'svg') {
      return ''
    }

    const walk = (node: Element): void => {
      for (const child of Array.from(node.children)) {
        if (FORBIDDEN_TAGS.has(child.tagName.toLowerCase())) {
          child.remove()
          continue
        }
        walk(child)
      }
      for (const attr of Array.from(node.attributes)) {
        const name = attr.name.toLowerCase()
        const val = attr.value.trim().toLowerCase()
        if (name.startsWith('on')) {
          node.removeAttribute(attr.name)
        } else if ((name === 'href' || name === 'xlink:href') && val.startsWith('javascript:')) {
          node.removeAttribute(attr.name)
        }
      }
    }

    walk(svgEl)
    if (!svgEl.getAttribute('xmlns')) {
      svgEl.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    }
    return svgEl.outerHTML
  }

  // Pure string fallback for Node/SSR environments without DOMParser
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg\s*>/i.test(trimmed)) {
    return ''
  }
  const stripped = trimmed
    .replace(/<(script|foreignObject|iframe|object|embed|link|meta)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|foreignObject|iframe|object|embed|link|meta)\b[^>]*\/\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
  return stripped
}

/**
 * Converts raw SVG markup into an isolated `data:image/svg+xml;base64,...` URL
 * suitable for `<img src={...} />` rendering (never injected into host DOM via innerHTML).
 */
export function svgToSafeDataUrl(rawSvg: string): string {
  const cleaned = cleanRawSvgMarkup(rawSvg)
  if (!cleaned) return ''
  return `data:image/svg+xml;base64,${encodeUtf8Base64(cleaned)}`
}

export const sanitizeSvgForPreview = svgToSafeDataUrl
