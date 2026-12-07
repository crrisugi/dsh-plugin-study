import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

export interface SvgLightboxProps {
  readonly title: string
  readonly src: string
  readonly onClose: () => void
}

export function SvgLightbox(props: SvgLightboxProps): ReactNode {
  const { title, src, onClose } = props

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const modal = (
    <div
      className="dsh-study-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="dsh-study-lightbox-dialog"
        onClick={(ev) => ev.stopPropagation()}
      >
        <div className="dsh-study-lightbox-head">
          <span className="dsh-study-lightbox-title">{title}</span>
          <button type="button" className="dsh-study-btn" onClick={onClose}>
            关闭 (Esc)
          </button>
        </div>
        <div className="dsh-study-lightbox-stage">
          <img src={src} alt={title} className="dsh-study-lightbox-img" />
        </div>
      </div>
    </div>
  )

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(modal, document.body)
  }
  return modal
}
