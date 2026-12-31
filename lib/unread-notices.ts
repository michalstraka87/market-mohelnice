const UNREAD_TITLE_PREFIX = /^\(\d+\+?\)\s+/

export const UNREAD_MESSAGES_CHANGED_EVENT = 'market-mohelnice:unread-messages-changed'
export const UNREAD_NOTICE_SESSION_KEY = 'mm-unread-initial-notice'
export const UNREAD_TOAST_MS = 8000

export function isMessagesPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false
  return pathname === '/zpravy' || pathname.startsWith('/zpravy/')
}

export function formatUnreadBadge(count: number): string {
  return count > 9 ? '9+' : String(count)
}

export function stripUnreadTitlePrefix(title: string): string {
  return title.replace(UNREAD_TITLE_PREFIX, '')
}

export function formatUnreadDocumentTitle(count: number, currentTitle: string): string {
  const base = stripUnreadTitlePrefix(currentTitle).trim() || 'Market Mohelnice'
  if (count <= 0) return base
  return `(${formatUnreadBadge(count)}) ${base}`
}

export function applyUnreadDocumentTitle(count: number): void {
  if (typeof document === 'undefined') return
  const next = formatUnreadDocumentTitle(count, document.title)
  if (document.title !== next) document.title = next
}

export function notifyUnreadMessagesChanged(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(UNREAD_MESSAGES_CHANGED_EVENT))
}

export function hasSeenInitialUnreadNotice(): boolean {
  try {
    return sessionStorage.getItem(UNREAD_NOTICE_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function markInitialUnreadNoticeSeen(): void {
  try {
    sessionStorage.setItem(UNREAD_NOTICE_SESSION_KEY, '1')
  } catch {
    // Soukromé okno může sessionStorage zablokovat.
  }
}

export async function syncAppBadge(count: number): Promise<void> {
  if (typeof navigator === 'undefined') return

  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>
    clearAppBadge?: () => Promise<void>
  }

  try {
    if (count > 0) {
      if (typeof nav.setAppBadge === 'function') {
        await nav.setAppBadge(count)
      }
      return
    }

    if (typeof nav.clearAppBadge === 'function') {
      await nav.clearAppBadge()
    }
  } catch {
    // Badge API nemusí být dostupné mimo nainstalovanou aplikaci.
  }
}

export function unreadNoticeText(count: number): string {
  return count > 1 ? 'Máš nové zprávy' : 'Máš novou zprávu'
}

export function unreadCountAria(count: number): string {
  if (count === 1) return '1 nepřečtená zpráva'
  if (count > 1 && count < 5) return `${count} nepřečtené zprávy`
  return `${count} nepřečtených zpráv`
}

export function unreadMessagesHref(conversationId: string | null | undefined): string {
  return conversationId ? `/zpravy/${conversationId}` : '/zpravy'
}
