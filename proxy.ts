import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED = ['/pridat', '/profil', '/admin', '/zpravy']

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isProtected = PROTECTED.some(
    p => pathname === p || pathname.startsWith(p + '/')
  ) || /^\/inzerat\/[^/]+\/upravit\/?$/.test(pathname)

  if (!isProtected) {
    return NextResponse.next({ request })
  }

  const loginUrl = request.nextUrl.clone()
  loginUrl.pathname = '/prihlaseni'
  loginUrl.searchParams.set('redirect', pathname)

  try {
    let response = NextResponse.next({ request })

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            response = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    // getUser() validates the JWT with the Auth server. getSession() only reads cookies.
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.redirect(loginUrl)
    }

    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      const { data: profile } = await supabase
        .from('users')
        .select('is_admin')
        .eq('id', user.id)
        .single()

      if (!profile?.is_admin) {
        const homeUrl = request.nextUrl.clone()
        homeUrl.pathname = '/'
        homeUrl.search = ''
        return NextResponse.redirect(homeUrl)
      }
    }

    return response
  } catch {
    return NextResponse.redirect(loginUrl)
  }
}

export const config = {
  matcher: ['/pridat', '/pridat/:path*', '/profil', '/profil/:path*', '/admin', '/admin/:path*', '/zpravy', '/zpravy/:path*', '/inzerat/:id/upravit'],
}
