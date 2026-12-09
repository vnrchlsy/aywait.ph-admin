import { describe, expect, it } from 'vitest'
import { safeMailto } from './email'

describe('safeMailto', () => {
  it('links a plain address', () => {
    expect(safeMailto(' owner.one+x@example.com ')).toBe('mailto:owner.one+x@example.com')
  })
  it.each([
    'a@b.com?bcc=x@evil.com',
    'a@b.com&body=x',
    'javascript:alert(1)@x.com',
    'a b@c.com',
    'a@b@c.com',
    'a@b.com,c@d.com',
    'a@b',
    '',
  ])('rejects %s', (v) => {
    expect(safeMailto(v)).toBeNull()
  })
  it('rejects over-long addresses', () => {
    expect(safeMailto('a'.repeat(250) + '@b.com')).toBeNull()
  })
})
