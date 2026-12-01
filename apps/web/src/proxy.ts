import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers)
  headers.delete('x-voting-locale')
  const locale = request.nextUrl.pathname.split('/')[1]
  if (/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(locale)) headers.set('x-voting-locale', locale)
  return NextResponse.next({ request: { headers } })
}

export const config = {
  matcher: ['/((?!api/|_next/|media/|editorial/|candidates/|.*\\.[^/]+$).*)'],
}
