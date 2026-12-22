import { describe, expect, it } from 'vitest'
import { normalizePlate } from './plate'

describe('normalizePlate', () => {
  it('strips separators and uppercases', () => {
    expect(normalizePlate('abc-1234')).toBe('ABC1234')
  })

  it('trims and removes inner spaces', () => {
    expect(normalizePlate(' ABC 1234 ')).toBe('ABC1234')
  })

  it('rejects inputs shorter than 3 characters', () => {
    expect(normalizePlate('AB')).toBeNull()
  })

  it('rejects inputs with no A-Z or 0-9 characters', () => {
    expect(normalizePlate('😀')).toBeNull()
  })

  it('accepts the 15-digit MV file number on a temporary plate, and no other long number', () => {
    expect(normalizePlate('1301-00000123456')).toBe('130100000123456')
    expect(normalizePlate('13010000012345')).toBeNull()
    expect(normalizePlate('1301000001234567')).toBeNull()
    expect(normalizePlate('13010000012345A')).toBeNull()
  })

  it('rejects inputs longer than 8 characters', () => {
    expect(normalizePlate('ABCDEFGHJ')).toBeNull()
  })
})
