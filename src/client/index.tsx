import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import type { ReactNode } from 'react'
import { injectStudyStyles } from './styles.js'
import { StudyBlueprintTab, StudyBlueprintTabTitle } from './tab.js'

export const name = 'study-plugin-client'
export const inject = ['slots', 'sidebarRightTabs', 'uiSession']

export const TAB_ID = 'study-blueprint'

function encodeAddressSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/%3A/gi, ':')
}

export function buildSessionFileAddress(sessionId: string, relPosixPath: string): string {
  const cleanRel = relPosixPath
    .replace(/\\/g, '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(/^\/+/, '')
  const encodedPath = cleanRel
    .split('/')
    .filter(Boolean)
    .map(encodeAddressSegment)
    .join('/')
  return `dsh-resource://file/session/${encodeAddressSegment(sessionId)}/${encodedPath}`
}

interface SidebarRightLike {
  openResource?(address: string): void
}

export function apply(ctx: Context): void {
  injectStudyStyles()

  const layout = ctx.get('layout')
  const uiSession = ctx.get('uiSession')

  const handleOpenWorkspaceFile = (sessionId: string, relPosixPath: string): boolean => {
    if (!sessionId || !relPosixPath) return false
    const sidebarRight = (ctx as unknown as { get?(k: string): SidebarRightLike | undefined }).get?.(
      'sidebarRight',
    )
    if (!sidebarRight || typeof sidebarRight.openResource !== 'function') {
      return false
    }
    try {
      sidebarRight.openResource(buildSessionFileAddress(sessionId, relPosixPath))
      return true
    } catch {
      // Older DSH hosts without documentpreview resource provider throw on unknown URI
      return false
    }
  }

  ctx.sidebarRightTabs.register({
    id: TAB_ID,
    kind: TAB_ID,
    title: () => '伴学脉络',
    priority: 'extension',
  })

  ctx.slots.inject('sidebar.right.pane.tab', () =>
    ctx.slots.register(
      { name: 'sidebar.right.pane.tab', key: TAB_ID },
      function BoundStudyTab(_props: PropsRuntime<'sidebar.right.pane.tab'>): ReactNode {
        return (
          <StudyBlueprintTab
            uiSession={uiSession}
            onOpenChat={layout ? () => layout.selectPanel(null) : undefined}
            onOpenWorkspaceFile={handleOpenWorkspaceFile}
          />
        )
      },
    ),
  )

  ctx.slots.inject('sidebar.right.pane.tab.title', () =>
    ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, StudyBlueprintTabTitle),
  )
}
