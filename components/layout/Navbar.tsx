'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { completeSignOut } from '@/lib/auth-sign-out'
import { useUnreadMessages } from '@/components/messages/UnreadMessagesProvider'
import { formatUnreadBadge, unreadCountAria } from '@/lib/unread-notices'
import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'

export default function Navbar() {
  const pathname              = usePathname()
  const [user, setUser]       = useState<User | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { unreadCount } = useUnreadMessages()
  const supabase = createClient()

  // onAuthStateChange musí být SYNCHRONNÍ — async callback drží auth lock
  // a blokuje signInWithPassword / signOut
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Admin check — spouštíme mimo onAuthStateChange, aby neuvolal lock
  useEffect(() => {
    if (!user) { setIsAdmin(false); return }
    ;(supabase as any)
      .from('users').select('is_admin').eq('id', user.id).single()
      .then(({ data }: { data: { is_admin: boolean } | null }) => {
        setIsAdmin(data?.is_admin ?? false)
      })
  }, [user])

  // Zavři menu při změně stránky
  useEffect(() => { setMenuOpen(false) }, [pathname])

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    await completeSignOut(supabase)
    window.location.href = '/'
  }

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex items-center justify-between h-14">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="text-lg sm:text-xl font-bold whitespace-nowrap" style={{ color: '#DA251D' }}>
              Market<span className="sm:hidden"> Mohelnice</span>
            </span>
            <span className="text-xl font-light text-gray-600 hidden sm:inline">Mohelnice</span>
          </Link>

          {/* Střed: navigace — pouze desktop */}
          <div className="hidden md:flex items-center gap-5">
            <Link href="/o-nas" className="text-sm text-gray-500 hover:text-gray-800 transition-colors">
              O nás
            </Link>
            <Link href="/diskuze" className="text-sm text-gray-500 hover:text-gray-800 transition-colors">
              Diskuze
            </Link>
            {user && (
              <Link href="/zpravy" className="relative text-sm text-gray-500 hover:text-gray-800 transition-colors">
                Zprávy
                {unreadCount > 0 && (
                  <span className="absolute -top-2 -right-3 min-w-4 h-4 px-1 rounded-full text-[10px] leading-4 text-white text-center" style={{ backgroundColor: '#DA251D' }}>
                    {formatUnreadBadge(unreadCount)}
                  </span>
                )}
              </Link>
            )}
          </div>

          {/* Akce — desktop */}
          <div className="hidden md:flex items-center gap-2">
            <Link
              href="/pridat"
              className="brand-fill flex items-center gap-1.5 text-sm font-medium text-white px-4 py-2 rounded-full transition-colors"
            >
              <span className="text-base">+</span>
              <span>Přidat inzerát</span>
            </Link>

            {user ? (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Link href="/admin" className="text-sm font-medium px-3 py-2 rounded-full transition-colors" style={{ color: '#DA251D' }}>
                    🛡️ Admin
                  </Link>
                )}
                <Link href="/profil" className="text-sm text-gray-700 hover:text-gray-900 px-3 py-2 rounded-full hover:bg-gray-100 transition-colors">
                  Můj profil
                </Link>
                <button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="brand-fill text-sm font-medium text-white px-4 py-2 rounded-full transition-colors disabled:opacity-60"
                >
                  {signingOut ? 'Odhlašuji...' : 'Odhlásit'}
                </button>
              </div>
            ) : (
              <Link href="/prihlaseni" className="text-sm text-gray-700 hover:text-gray-900 px-3 py-2 rounded-full hover:bg-gray-100 transition-colors">
                Přihlásit
              </Link>
            )}
          </div>

          {/* Mobilní: tlačítko, zprávy a hamburger */}
          <div className="flex md:hidden items-center gap-1 flex-shrink-0">
            <Link
              href="/pridat"
              className="brand-fill flex items-center gap-1 text-sm font-medium text-white px-3 py-2 rounded-full"
            >
              <span>+</span>
              <span className="hidden xs:inline">Přidat</span>
            </Link>
            {user && (
              <Link
                href="/zpravy"
                className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
                aria-label={unreadCount > 0 ? `Zprávy, ${unreadCountAria(unreadCount)}` : 'Zprávy'}
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
                  <path d="M4 7.5 12 13l8-5.5" />
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full text-[10px] leading-4 text-white text-center" style={{ backgroundColor: '#DA251D' }}>
                    {formatUnreadBadge(unreadCount)}
                  </span>
                )}
              </Link>
            )}
            <button
              onClick={() => setMenuOpen(v => !v)}
              className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
              aria-label={user && unreadCount > 0 ? `Otevřít menu, ${unreadCountAria(unreadCount)}` : 'Otevřít menu'}
            >
              <div className="w-5 flex flex-col gap-1">
                <span className={`block h-0.5 bg-gray-600 transition-all duration-200 ${menuOpen ? 'rotate-45 translate-y-1.5' : ''}`} />
                <span className={`block h-0.5 bg-gray-600 transition-all duration-200 ${menuOpen ? 'opacity-0' : ''}`} />
                <span className={`block h-0.5 bg-gray-600 transition-all duration-200 ${menuOpen ? '-rotate-45 -translate-y-1.5' : ''}`} />
              </div>
              {user && unreadCount > 0 && !menuOpen && (
                <span
                  className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: '#DA251D' }}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobilní menu — dropdown */}
      {menuOpen && (
        <div className="md:hidden bg-white border-t border-gray-100 px-4 py-4 space-y-1 shadow-md">
          <Link href="/" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
            🏠 Market Mohelnice
          </Link>
          <Link href="/o-nas" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
            ℹ️ O nás
          </Link>
          <Link href="/diskuze" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
            💬 Diskuze
          </Link>
          {user && (
            <Link href="/zpravy" className="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
              <span>✉️ Zprávy</span>
              {unreadCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full text-[11px] leading-5 text-white text-center" style={{ backgroundColor: '#DA251D' }}>
                  {formatUnreadBadge(unreadCount)}
                </span>
              )}
            </Link>
          )}
          <Link href="/aplikace" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
            📱 Aplikace do mobilu
          </Link>

          <div className="border-t border-gray-100 my-2" />

          {user ? (
            <>
              {isAdmin && (
                <Link href="/admin" className="block px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-red-50 transition-colors" style={{ color: '#DA251D' }}>
                  🛡️ Administrace
                </Link>
              )}
              <Link href="/profil" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                👤 Můj profil
              </Link>
              <button
                onClick={handleSignOut}
                disabled={signingOut}
                className="brand-fill w-full text-center px-3 py-2.5 rounded-xl text-sm font-medium text-white transition-colors disabled:opacity-60"
              >
                {signingOut ? 'Odhlašuji...' : 'Odhlásit se'}
              </button>
            </>
          ) : (
            <>
              <Link href="/prihlaseni" className="block px-3 py-2.5 rounded-xl text-sm text-gray-700 hover:bg-gray-50 transition-colors">
                Přihlásit se
              </Link>
              <Link href="/registrace" className="brand-fill block px-3 py-2.5 rounded-xl text-sm font-medium text-white text-center">
                Zaregistrovat se
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  )
}
