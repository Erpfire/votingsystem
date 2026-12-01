import { randomInt } from 'node:crypto'
import { validSignature, voteSignature } from './voter-session'

export type CaptchaChallenge =
  | { mode: 'local'; prompt: string; challenge: string }
  | { mode: 'turnstile'; siteKey: string }
  | { mode: 'unavailable' }

const expiresIn = 300_000
const turnstileKey = () => process.env.TURNSTILE_SITE_KEY
const turnstileSecret = () => process.env.TURNSTILE_SECRET_KEY
function hostname() {
  try { return new URL(process.env.AUTH_URL || '').hostname } catch { return '' }
}

function localOnly() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname()) && !turnstileKey() && !turnstileSecret()
}

export function makeCaptcha(comparisonId: string, visitor: string): CaptchaChallenge {
  const siteKey = turnstileKey()
  if (siteKey && turnstileSecret()) return { mode: 'turnstile', siteKey }
  if (!localOnly()) return { mode: 'unavailable' }

  // Local deployments can demonstrate the guest flow without external credentials.
  const left = randomInt(2, 12)
  const right = randomInt(2, 12)
  const parts = [Date.now() + expiresIn, left, right].join('.')
  const signature = voteSignature('local-captcha', [comparisonId, visitor, parts].join('.'))
  return { mode: 'local', prompt: left + ' + ' + right, challenge: parts + '.' + signature }
}

export async function verifyCaptcha(token: string | undefined, comparisonId: string, visitor: string, idempotencyKey: string) {
  if (!token) return false
  const secret = turnstileSecret()
  if (turnstileKey() && secret) {
    try {
      const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ secret, response: token, idempotency_key: idempotencyKey }),
        signal: AbortSignal.timeout(7_000), cache: 'no-store',
      })
      if (!response.ok) return false
      const result = await response.json()
      return result.success === true && result.hostname === hostname() && result.action === 'vote' && result.cdata === comparisonId
    } catch { return false }
  }
  if (!localOnly()) return false

  const parts = token.split('.')
  if (parts.length !== 5 || !/^\d{1,2}$/.test(parts[4])) return false
  const [expires, left, right, signature, answer] = parts
  if (Number(expires) < Date.now() || Number(expires) > Date.now() + expiresIn) return false
  const expected = voteSignature('local-captcha', [comparisonId, visitor, expires, left, right].join('.'))
  return validSignature(expected, signature) && Number(answer) === Number(left) + Number(right)
}
