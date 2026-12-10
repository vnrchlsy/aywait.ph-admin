import { describe, expect, it } from 'vitest'
import { hiddenSince } from './hiddenSince'

describe('hiddenSince', () => {
  it('formats contested_at in Manila time', () => {
    // 2026-12-09 16:30 UTC is 2026-12-10 00:30 in Manila (UTC+8)
    expect(hiddenSince('2026-12-09T16:30:00Z', 'contested')).toMatch(/^Hidden since Dec 10, 2026, 12:30\sAM$/)
  })

  it('is empty unless the report is contested with a time', () => {
    expect(hiddenSince(null, 'contested')).toBeNull()
    expect(hiddenSince('2026-12-09T16:30:00Z', 'verified')).toBeNull()
    expect(hiddenSince('not a date', 'contested')).toBeNull()
  })
})
