import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const cookieName = 'voting-desk-voter'
const lifetime = 365 * 24 * 60 * 60

export function voteSignature(purpose: string, payload: string) {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret.length < 32) throw new Error('AUTH_SECRET is required for voting.')
  return createHmac('sha256', secret).update(purpose).update('\0').update(payload).digest('base64url')
}

export function validSignature(expected: string, provided: string) {
  const a = Buffer.from(expected)
  const b = Buffer.from(provided)
  return a.length === b.length && timingSafeEqual(a, b)
}

function unpack(value: string | undefined) {
  if (!value) return undefined
  const [token, expires, signature] = value.split('.')
  if (!token || !/^[a-zA-Z0-9_-]{43}$/.test(token) || !expires || !/^\d{13}$/.test(expires) || Number(expires) < Date.now() || !signature) return undefined
  const expected = voteSignature('voter-cookie', token + '.' + expires)
  return validSignature(expected, signature) ? token : undefined
}

export async function voterHash() {
  const token = unpack((await cookies()).get(cookieName)?.value)
  return token ? voteSignature('voter-ledger', token) : undefined
}

export async function ensureVoterSession() {
  const jar = await cookies()
  const current = unpack(jar.get(cookieName)?.value)
  if (current) return voteSignature('voter-ledger', current)

  const token = randomBytes(32).toString('base64url')
  const payload = token + '.' + (Date.now() + lifetime * 1000)
  jar.set(cookieName, payload + '.' + voteSignature('voter-cookie', payload), {
    httpOnly: true, sameSite: 'lax', maxAge: lifetime, path: '/',
    secure: process.env.AUTH_URL?.startsWith('https://') ?? process.env.NODE_ENV === 'production',
  })
  return voteSignature('voter-ledger', token)
}
