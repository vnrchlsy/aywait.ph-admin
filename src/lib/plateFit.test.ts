import { describe, expect, it } from 'vitest'
import { plateFontScale } from './plateFit'

describe('plateFontScale', () => {
  it('is 1 for 8 characters or fewer', () => {
    expect(plateFontScale('ABC1234')).toBe(1)
  })
  it('ignores spaces', () => {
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
})
