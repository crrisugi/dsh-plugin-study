import type { Context } from '@deepseek-ai/cordis'
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar-right/client'
import { useSyncExternalStore, type ReactNode } from 'react'
import { notifyStudyRefresh } from './refresh-bus.js'
import { injectStudyStyles } from './styles.js'
import { StudyBlueprintTab, StudyBlueprintTabTitle } from './tab.js'
import { StudyPlotToolView, StudySyncToolView, type StudyToolViewProps } from './tool-views.js'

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
  openTab?(kind: string): void
}

interface ConversationLike {
  send?(prompt: string): Promise<unknown> | unknown
}

interface SessionsServiceLike {
  scope?(sessionId: string): {
    get?(key: 'conversation'): ConversationLike | undefined
  } | undefined
}

interface UiConversationLike {
  events?: {
    register?(definition: {
      kind: string
      match(event: Record<string, unknown>): { id: string; role: 'start' | 'update' } | null
      start(context: unknown, match: { event: Record<string, unknown> }): Record<string, unknown>
      update(
        context: { state: Record<string, unknown> },
        match: { event: Record<string, unknown> },
      ): Record<string, unknown>
      buildLocationData(): null
    }): (() => void) | void
  }
}

interface UntypedSlotsLike {
  inject(slotName: string, fn: () => (() => void) | void): void
  register(
    options: { name: string; key: string },
    component: (props: StudyToolViewProps) => ReactNode,
  ): () => void
}

interface HostClientContextSlice {
  get?(key: string): unknown
  inject?(deps: readonly string[], callback: (subCtx: HostClientContextSlice) => void): void
  effect?(fn: () => (() => void) | void): void
}

export function sendPromptThroughSessions(
  sessions: SessionsServiceLike | undefined,
  sessionId: string,
  prompt: string,
): Promise<boolean> {
  if (!sessions || typeof sessions.scope !== 'function' || !sessionId || !prompt) {
    return Promise.resolve(false)
  }
  return Promise.resolve()
    .then(async () => {
      const conv = sessions.scope?.(sessionId)?.get?.('conversation')
      if (!conv || typeof conv.send !== 'function') return false
      await conv.send(prompt)
      return true
    })
    .catch(() => false)
}

export function apply(ctx: Context): void {
  injectStudyStyles()

  const host = ctx as unknown as HostClientContextSlice
  const layout = ctx.get('layout')
  const uiSession = ctx.get('uiSession')

  let sessionsSvc = host.get?.('sessions') as SessionsServiceLike | undefined
  const senderListeners = new Set<() => void>()
  const setSessionsSvc = (next: SessionsServiceLike | undefined): void => {
    if (sessionsSvc === next) return
    sessionsSvc = next
    for (const fn of [...senderListeners]) fn()
  }

  if (!sessionsSvc) {
    host.inject?.(['sessions'], (subCtx) => {
      const resolved = subCtx.get?.('sessions') as SessionsServiceLike | undefined
      if (subCtx.effect) {
        subCtx.effect(() => {
          setSessionsSvc(resolved)
          return () => setSessionsSvc(undefined)
        })
      } else {
        setSessionsSvc(resolved)
      }
    })
  }

  const mountConversationEvents = (svc: UiConversationLike | undefined, target: HostClientContextSlice): void => {
    const reg = svc?.events?.register
    if (typeof reg !== 'function') return
    const registerDef = () => {
      const dispose = reg.call(svc!.events, {
        kind: 'dshStudyBlueprintEvents',
        match(event) {
          if (event.type !== 'tool/result') return null
          const data = event.data as
            | {
                turn?: unknown
                sessionId?: unknown
                message?: { isError?: boolean }
                meta?: Record<string, unknown>
              }
            | undefined
          if (data?.message?.isError) return null
          if (!data?.meta?.dshStudySync && !data?.meta?.dshStudyPlot) return null
          const sid = typeof data.sessionId === 'string' ? data.sessionId : undefined
          notifyStudyRefresh(sid)
          return null
        },
        start() {
          return {}
        },
        update(context) {
          return context.state
        },
        buildLocationData() {
          return null
        },
      })
      return typeof dispose === 'function' ? dispose : () => {}
    }
    if (target.effect) target.effect(registerDef)
    else registerDef()
  }

  const existingUiConv = host.get?.('uiConversation') as UiConversationLike | undefined
  if (existingUiConv) {
    mountConversationEvents(existingUiConv, host)
  } else {
    host.inject?.(['uiConversation'], (subCtx) => {
      mountConversationEvents(subCtx.get?.('uiConversation') as UiConversationLike | undefined, subCtx)
    })
  }

  const handleOpenWorkspaceFile = (sessionId: string, relPosixPath: string): boolean => {
    if (!sessionId || !relPosixPath) return false
    const sidebarRight = host.get?.('sidebarRight') as SidebarRightLike | undefined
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

  const handleOpenStudyTab = (): void => {
    const sidebarRight = host.get?.('sidebarRight') as SidebarRightLike | undefined
    sidebarRight?.openTab?.(TAB_ID)
  }

  const handleSendPrompt = (sessionId: string, prompt: string): Promise<boolean> =>
    sendPromptThroughSessions(sessionsSvc, sessionId, prompt)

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
        const canDirectSend = useSyncExternalStore(
          (onChange) => {
            senderListeners.add(onChange)
            return () => {
              senderListeners.delete(onChange)
            }
          },
          () => Boolean(sessionsSvc && typeof sessionsSvc.scope === 'function'),
          () => false,
        )
        return (
          <StudyBlueprintTab
            uiSession={uiSession}
            onOpenChat={layout ? () => layout.selectPanel(null) : undefined}
            onOpenWorkspaceFile={handleOpenWorkspaceFile}
            canDirectSend={canDirectSend}
            onSendPrompt={handleSendPrompt}
          />
        )
      },
    ),
  )

  ctx.slots.inject('sidebar.right.pane.tab.title', () =>
    ctx.slots.register({ name: 'sidebar.right.pane.tab.title', key: TAB_ID }, StudyBlueprintTabTitle),
  )

  const dynamicSlots = ctx.slots as unknown as UntypedSlotsLike
  dynamicSlots.inject('tool.call.toolview', () =>
    dynamicSlots.register(
      { name: 'tool.call.toolview', key: 'study_render_plot' },
      function BoundStudyPlotToolView(props: StudyToolViewProps): ReactNode {
        return <StudyPlotToolView {...props} uiSession={uiSession} />
      },
    ),
  )
  dynamicSlots.inject('tool.call.toolview', () =>
    dynamicSlots.register(
      { name: 'tool.call.toolview', key: 'study_sync_blueprint' },
      function BoundStudySyncToolView(props: StudyToolViewProps): ReactNode {
        return <StudySyncToolView {...props} uiSession={uiSession} onOpenStudyTab={handleOpenStudyTab} />
      },
    ),
  )
}
