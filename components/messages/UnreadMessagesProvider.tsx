'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { getUnreadMessageSummary, MESSAGE_POLL_MS } from '@/lib/messaging'
import {
  applyUnreadDocumentTitle,
  hasSeenInitialUnreadNotice,
  isMessagesPath,
  markInitialUnreadNoticeSeen,
  syncAppBadge,
  UNREAD_MESSAGES_CHANGED_EVENT,
  UNREAD_TOAST_MS,
  unreadMessagesHref,
  unreadNoticeText,
} from '@/lib/unread-notices'

type UnreadMessagesContextValue = {
  unreadCount: number
  refreshUnread: () => Promise<void>
}

const UnreadMessagesContext = createContext<UnreadMessagesContextValue>({
  unreadCount: 0,
  refreshUnread: async () => {},
})

export function useUnreadMessages() {
  return useContext(UnreadMessagesContext)
}

type NoticeState = {
  href: string
  text: string
}

export function UnreadMessagesProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const supabase = createClient()
  const [user, setUser] = useState<User | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notice, setNotice] = useState<NoticeState | null>(null)

  const unreadCountRef = useRef(0)
  const previousCountRef = useRef<number | null>(null)
  const hideTimerRef = useRef<number | null>(null)
  const pathnameRef = useRef(pathname)
  const userRef = useRef<User | null>(null)

  pathnameRef.current = pathname
  userRef.current = user
  unreadCountRef.current = unreadCount

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }
  }, [])

  const hideNotice = useCallback(() => {
    clearHideTimer()
    setNotice(null)
  }, [clearHideTimer])

  const showNotice = useCallback((count: number, conversationId: string | null) => {
    if (isMessagesPath(pathnameRef.current)) return

    clearHideTimer()
    setNotice({
      href: unreadMessagesHref(conversationId),
      text: unreadNoticeText(count),
    })
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = null
      setNotice(null)
    }, UNREAD_TOAST_MS)
  }, [clearHideTimer])

  const applyUnreadState = useCallback((count: number, conversationId: string | null) => {
    const previous = previousCountRef.current
    previousCountRef.current = count
    setUnreadCount(count)
    applyUnreadDocumentTitle(count)
    void syncAppBadge(count)

    if (isMessagesPath(pathnameRef.current)) {
      hideNotice()
      if (previous === null) markInitialUnreadNoticeSeen()
      return
    }

    if (previous === null) {
      if (count > 0 && !hasSeenInitialUnreadNotice()) {
        showNotice(count, conversationId)
      }
      if (count > 0) markInitialUnreadNoticeSeen()
      return
    }

    if (count > previous) {
      showNotice(count, conversationId)
    }
  }, [hideNotice, showNotice])

  const refreshUnread = useCallback(async () => {
    const currentUser = userRef.current
    if (!currentUser) {
      previousCountRef.current = 0
      setUnreadCount(0)
      applyUnreadDocumentTitle(0)
      void syncAppBadge(0)
      hideNotice()
      return
    }

    const summary = await getUnreadMessageSummary(supabase, currentUser.id)
    if (userRef.current?.id !== currentUser.id) return
    applyUnreadState(summary.count, summary.latestConversationId)
  }, [applyUnreadState, hideNotice, supabase])

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    previousCountRef.current = null
    if (!user) {
      setUnreadCount(0)
      applyUnreadDocumentTitle(0)
      void syncAppBadge(0)
      hideNotice()
      return
    }

    let cancelled = false

    const loadUnread = async () => {
      const summary = await getUnreadMessageSummary(supabase, user.id)
      if (cancelled) return
      applyUnreadState(summary.count, summary.latestConversationId)
    }

    void loadUnread()
    const timer = window.setInterval(() => {
      void loadUnread()
    }, MESSAGE_POLL_MS)

    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadUnread()
    }
    const onUnreadChanged = () => {
      void loadUnread()
    }

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener(UNREAD_MESSAGES_CHANGED_EVENT, onUnreadChanged)

    return () => {
      cancelled = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener(UNREAD_MESSAGES_CHANGED_EVENT, onUnreadChanged)
    }
  }, [user, supabase, applyUnreadState, hideNotice])

  useEffect(() => {
    if (!user) return
    void refreshUnread()
  }, [pathname, user, refreshUnread])

  useEffect(() => {
    applyUnreadDocumentTitle(unreadCountRef.current)

    const reapply = () => applyUnreadDocumentTitle(unreadCountRef.current)
    const observer = new MutationObserver(reapply)
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })

    const timeoutIds = [0, 50, 200].map(delay => window.setTimeout(reapply, delay))

    return () => {
      observer.disconnect()
      timeoutIds.forEach(id => window.clearTimeout(id))
    }
  }, [pathname, unreadCount])

  useEffect(() => {
    if (isMessagesPath(pathname)) hideNotice()
  }, [pathname, hideNotice])

  useEffect(() => () => clearHideTimer(), [clearHideTimer])

  const value = useMemo(
    () => ({ unreadCount, refreshUnread }),
    [unreadCount, refreshUnread],
  )

  return (
    <UnreadMessagesContext.Provider value={value}>
      {children}
      {notice && (
        <div className="fixed top-[4.25rem] right-3 z-50 w-[min(calc(100%-1.5rem),22rem)] pointer-events-none sm:right-4">
          <div
            role="status"
            className="pointer-events-auto flex items-center gap-2 rounded-xl border border-red-100 bg-white px-3 py-2.5 shadow-lg"
          >
            <span
              className="h-2.5 w-2.5 flex-shrink-0 rounded-full"
              style={{ backgroundColor: '#DA251D' }}
              aria-hidden="true"
            />
            <p className="min-w-0 flex-1 text-sm text-gray-800">{notice.text}</p>
            <Link
              href={notice.href}
              onClick={hideNotice}
              className="flex-shrink-0 text-sm font-medium"
              style={{ color: '#DA251D' }}
            >
              Zobrazit
            </Link>
            <button
              type="button"
              onClick={hideNotice}
              className="flex-shrink-0 rounded-md px-1.5 py-0.5 text-sm text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              aria-label="Zavřít"
            >
              ×
            </button>
          </div>
        </div>
      )}
    </UnreadMessagesContext.Provider>
  )
}
