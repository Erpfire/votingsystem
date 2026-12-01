export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  return origin === null || origin === new URL(process.env.AUTH_URL || request.url).origin
}
