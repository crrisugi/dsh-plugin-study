const STYLE_ATTR = 'data-dsh-plugin-study-styles'

const CSS_TEXT = `
.dsh-study-root {
  --dsh-study-done: #059669;
  --dsh-study-done-border: rgba(5, 150, 105, 0.42);
  --dsh-study-core-bg: rgba(217, 119, 6, 0.15);
  --dsh-study-core-fg: #b45309;
  --dsh-study-danger: #dc2626;
  --dsh-study-danger-bg: rgba(220, 38, 38, 0.08);
  --dsh-study-active-bg: rgba(37, 99, 235, 0.07);
  --dsh-study-banner-bg: rgba(37, 99, 235, 0.08);
  --dsh-study-banner-border: rgba(37, 99, 235, 0.35);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 14px 20px;
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
  font-family: var(--dsh-font-family-text, inherit);
  font-size: var(--dsh-content-font-size, 13px);
  line-height: 1.55;
  color: var(--dsw-alias-label-primary, var(--dsh-fg, inherit));
}
body[data-ds-dark-theme] .dsh-study-root,
body[data-ds-dark-theme] .dsh-study-toolview {
  --dsh-study-done: #34d399;
  --dsh-study-done-border: rgba(52, 211, 153, 0.45);
  --dsh-study-core-bg: rgba(251, 191, 36, 0.16);
  --dsh-study-core-fg: #fbbf24;
  --dsh-study-danger: #f87171;
  --dsh-study-danger-bg: rgba(248, 113, 113, 0.12);
  --dsh-study-active-bg: rgba(59, 130, 246, 0.13);
  --dsh-study-banner-bg: rgba(59, 130, 246, 0.14);
  --dsh-study-banner-border: rgba(96, 165, 250, 0.42);
}
.dsh-study-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.dsh-study-select {
  flex: 1;
  min-width: 0;
  padding: 5px 8px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.32));
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.08));
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12.5px;
}
.dsh-study-btn {
  padding: 4px 9px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.32));
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12px;
  cursor: pointer;
  transition: background-color 220ms cubic-bezier(0.2, 0.8, 0.2, 1), border-color 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dsh-study-btn:disabled {
  opacity: 0.58;
  cursor: default;
}
.dsh-study-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(148, 163, 184, 0.14));
}
.dsh-study-btn-primary {
  border-color: var(--dsw-alias-state-business-primary, #2563eb);
  color: var(--dsw-alias-state-business-primary, #2563eb);
}
.dsh-study-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.dsh-study-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  background: rgba(37, 99, 235, 0.14);
  color: var(--dsw-alias-state-business-primary, #3b82f6);
}
.dsh-study-badge-muted {
  background: var(--dsw-alias-bg-layer-1, rgba(100, 116, 139, 0.14));
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-badge-core {
  background: var(--dsh-study-core-bg, rgba(217, 119, 6, 0.15));
  color: var(--dsh-study-core-fg, #b45309);
}
.dsh-study-badge-btn {
  border: none;
  cursor: pointer;
}
.dsh-study-progress-track {
  height: 5px;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.22));
  overflow: hidden;
}
.dsh-study-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--dsh-study-done, #059669);
  transition: width 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dsh-study-section {
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.28));
  border-radius: var(--dsw-radius-md, 8px);
  padding: 10px 12px;
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.05));
}
.dsh-study-section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary, inherit);
  margin: 0 0 6px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.dsh-study-kv {
  margin: 4px 0;
  font-size: 12.5px;
  word-break: break-word;
}
.dsh-study-card-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dsh-study-card {
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.28));
  border-radius: var(--dsw-radius-md, 8px);
  padding: 9px 11px;
  background: var(--dsw-alias-bg-base, transparent);
  transition: border-color 220ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color 220ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dsh-study-card-active {
  border-color: var(--dsw-alias-state-business-primary, #2563eb);
  background: var(--dsh-study-active-bg, rgba(37, 99, 235, 0.07));
}
.dsh-study-card-done {
  border-color: var(--dsh-study-done-border, rgba(5, 150, 105, 0.42));
}
.dsh-study-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-weight: 600;
  font-size: 12.5px;
}
.dsh-study-card-summary {
  margin-top: 4px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-status-done { color: var(--dsh-study-done, #059669); font-size: 11.5px; font-weight: 600; }
.dsh-study-status-active { color: var(--dsw-alias-state-business-primary, #3b82f6); font-size: 11.5px; font-weight: 600; }
.dsh-study-status-pending { color: var(--dsw-alias-label-tertiary, inherit); opacity: 0.72; font-size: 11.5px; }
.dsh-study-md-preview {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: var(--dsw-radius-sm, 6px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.24));
  background: var(--dsw-alias-bg-base, rgba(148, 163, 184, 0.05));
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12.5px;
  line-height: 1.62;
  max-height: 360px;
  overflow-y: auto;
  word-break: break-word;
}
.dsh-study-md-h1 { font-size: 13.5px; font-weight: 700; margin: 2px 0 8px; }
.dsh-study-md-h2 { font-size: 12.5px; font-weight: 700; margin: 10px 0 4px; }
.dsh-study-md-h3 { font-size: 12px; font-weight: 600; margin: 8px 0 4px; }
.dsh-study-md-p { margin: 4px 0; }
.dsh-study-md-hr {
  border: none;
  border-top: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.32));
  margin: 10px 0;
}
.dsh-study-md-quote {
  margin: 6px 0;
  padding: 6px 10px;
  border-left: 3px solid var(--dsw-alias-state-business-primary, #3b82f6);
  border-radius: 0 var(--dsw-radius-sm, 6px) var(--dsw-radius-sm, 6px) 0;
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.08));
}
.dsh-study-md-quote .dsh-study-md-p { margin: 3px 0; }
.dsh-study-md-li { display: flex; gap: 6px; margin: 4px 0; }
.dsh-study-md-bullet { color: var(--dsw-alias-label-tertiary, inherit); flex-shrink: 0; }
.dsh-study-md-table-wrap {
  margin: 8px 0;
  overflow-x: auto;
}
.dsh-study-md-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.dsh-study-md-table th,
.dsh-study-md-table td {
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.32));
  padding: 4px 8px;
  text-align: left;
  vertical-align: top;
}
.dsh-study-md-table th {
  font-weight: 600;
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.1));
}
.dsh-study-md-muted { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, inherit); margin: 4px 0; }
.dsh-study-inline-code {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11.5px;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.14));
}
.dsh-study-code-lang {
  margin: 6px 0 2px;
  font-size: 11px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-code-block {
  margin: 6px 0;
  padding: 8px 10px;
  border-radius: 6px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.24));
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.1));
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: var(--dsh-code-font-size, 11.5px);
  overflow-x: auto;
  white-space: pre;
}
.dsh-study-inline-figure {
  margin: 8px 0;
}
.dsh-study-figcaption {
  margin-top: 4px;
  text-align: center;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-svg-box {
  margin-top: 6px;
  padding: 8px;
  border-radius: var(--dsw-radius-md, 8px);
  background: #f4f6f8;
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.35));
}
.dsh-study-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dsh-study-empty {
  padding: 18px 14px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px dashed var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.4));
  color: var(--dsw-alias-label-secondary, inherit);
  text-align: left;
  font-size: 12.5px;
}
.dsh-study-update-banner {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid var(--dsh-study-banner-border, rgba(37, 99, 235, 0.35));
  background: var(--dsh-study-banner-bg, rgba(37, 99, 235, 0.08));
  font-size: 12px;
}
.dsh-study-update-banner-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-weight: 600;
  color: var(--dsw-alias-state-business-primary, #3b82f6);
}
.dsh-study-update-banner-sub {
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-update-banner-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dsh-study-link-btn {
  text-decoration: none;
  display: inline-flex;
  align-items: center;
}
.dsh-study-error-box {
  border-color: var(--dsh-study-danger, #dc2626);
  background: var(--dsh-study-danger-bg, rgba(220, 38, 38, 0.08));
  color: var(--dsh-study-danger, #dc2626);
}
.dsh-study-zoomable {
  cursor: zoom-in;
}
.dsh-study-svg-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-toolview {
  --dsh-study-core-bg: rgba(217, 119, 6, 0.15);
  --dsh-study-core-fg: #b45309;
  --dsh-study-danger: #dc2626;
  --dsh-study-danger-bg: rgba(220, 38, 38, 0.08);
  margin: 4px 0;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.28));
  background: var(--dsw-alias-bg-layer-1, rgba(148, 163, 184, 0.06));
  color: var(--dsw-alias-label-primary, inherit);
  font-family: var(--dsh-font-family-text, inherit);
  font-size: 12.5px;
  line-height: 1.5;
}
.dsh-study-toolview-muted {
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-toolview-error {
  border-color: var(--dsh-study-danger, #dc2626);
  background: var(--dsh-study-danger-bg, rgba(220, 38, 38, 0.08));
  color: var(--dsh-study-danger, #dc2626);
}
.dsh-study-toolview-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}
.dsh-study-toolview-main {
  min-width: 0;
  word-break: break-word;
}
.dsh-study-toolview-sub {
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 12px;
}
.dsh-study-toolview-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.dsh-study-toolview-warn {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--dsh-study-danger, #dc2626);
}
.dsh-study-toolview-list {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary, inherit);
}
.dsh-study-lightbox-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-sizing: border-box;
  background: rgba(15, 23, 42, 0.72);
}
.dsh-study-lightbox-dialog {
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: min(92vw, 1080px);
  max-height: 90vh;
  padding: 12px 14px 14px;
  box-sizing: border-box;
  border-radius: var(--dsw-radius-md, 10px);
  border: 1px solid var(--dsw-alias-border-l3, rgba(148, 163, 184, 0.35));
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, #0f172a);
  box-shadow: 0 20px 48px rgba(0, 0, 0, 0.36);
}
body[data-ds-dark-theme] .dsh-study-lightbox-dialog {
  background: var(--dsw-alias-bg-layer-1, #1e293b);
  color: var(--dsw-alias-label-primary, #f8fafc);
}
.dsh-study-lightbox-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.dsh-study-lightbox-title {
  font-size: 13px;
  font-weight: 600;
  word-break: break-word;
}
.dsh-study-lightbox-stage {
  overflow: auto;
  padding: 12px;
  border-radius: var(--dsw-radius-sm, 8px);
  background: #f8fafc;
  border: 1px solid rgba(148, 163, 184, 0.32);
}
.dsh-study-lightbox-img {
  display: block;
  max-width: min(86vw, 1020px);
  max-height: 76vh;
  width: auto;
  height: auto;
  margin: 0 auto;
}
@media (prefers-reduced-motion: reduce) {
  .dsh-study-btn,
  .dsh-study-progress-fill,
  .dsh-study-card {
    transition: none;
  }
}
`

export function injectStudyStyles(): void {
  if (typeof document === 'undefined') return
  if (document.querySelector(`style[${STYLE_ATTR}]`)) return
  const style = document.createElement('style')
  style.setAttribute(STYLE_ATTR, '1')
  style.textContent = CSS_TEXT
  document.head.appendChild(style)
}
