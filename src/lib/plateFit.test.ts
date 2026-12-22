import { describe, expect, it } from 'vitest'
import { plateFontScale } from './plateFit'

describe('plateFontScale', () => {
  it('is 1 for 8 characters or fewer', () => {
    expect(plateFontScale('ABC1234')).toBe(1)
  })
  it('barely counts spaces', () => {
    expect(plateFontScale('ABC 1234')).toBe(1)
  })
  it('is 0.72 at 12 characters', () => {
    expect(plateFontScale('ABCD1234XYZ9')).toBe(0.72)
  })
  it('scales between 8 and 12 characters', () => {
    const s = plateFontScale('ABCD12345')
    expect(s).toBeGreaterThan(0.72)
    expect(s).toBeLessThan(1)
  })
  it('keeps shrinking for a 15-digit temporary plate', () => {
    expect(plateFontScale('130100000123456')).toBeCloseTo(0.576)
  })
  it('counts spaces at partial weight', () => {
    expect(plateFontScale('ABCD 1234')).toBeLessThan(1)
  })
  it('treats wide glyphs (W, M) as wider', () => {
    expect(plateFontScale('WWWWWWWW')).toBeLessThan(plateFontScale('ABCD1234'))
    expect(plateFontScale('WWWWWWWW')).toBeGreaterThanOrEqual(0.72)
  })
})
