export type StudyRefreshListener = (sessionId?: string | undefined) => void

const listeners = new Set<StudyRefreshListener>()

export function subscribeStudyRefresh(listener: StudyRefreshListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function notifyStudyRefresh(sessionId?: string | undefined): void {
  for (const listener of [...listeners]) {
    try {
      listener(sessionId)
    } catch {
      // Isolate listener errors from host event loop
    }
  }
}
