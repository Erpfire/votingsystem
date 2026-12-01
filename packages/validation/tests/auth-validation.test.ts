import { describe, expect, it } from 'vitest'
import { authOrigin, emailAddress, loginInput, verificationInput } from '../src'

describe('account validation', () => {
  it('canonicalizes email and rejects malformed addresses', () => {
    expect(emailAddress.parse('  Example@EXAMPLE.COM ')).toBe('example@example.com')
    expect(emailAddress.safeParse('some-text').success).toBe(false)
  })

  it('validates the verification token and preserves password whitespace', () => {
    const password = '  exact password  '
    const token = 'ab'.repeat(32)
    expect(verificationInput.parse({ token, name: '  Jane  ', password })).toEqual({
      token, name: 'Jane', password,
    })
    expect(verificationInput.safeParse({ token: 'invalid', name: 'Jane', password }).success).toBe(false)
    expect(verificationInput.safeParse({ token, name: 'Jane', password: 'short' }).success).toBe(false)
    expect(loginInput.parse({ email: 'jane@example.com', password }).password).toBe(password)
  })

  it('accepts only a canonical HTTP or HTTPS origin for verification links', () => {
    expect(authOrigin.parse('http://localhost:3000/')).toBe('http://localhost:3000')
    expect(authOrigin.safeParse('https://example.com/redirect').success).toBe(false)
    expect(authOrigin.safeParse('https://someone@example.com').success).toBe(false)
  })
})
