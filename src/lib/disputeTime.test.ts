import { describe, expect, it } from 'vitest'
import { dueState } from './disputeTime'

const HOUR = 3_600_000
const created = new Date('2026-12-01T00:00:00Z')
const at = (h: number) => new Date(created.getTime() + h * HOUR)

describe('dueState', () => {
  it('is due in 48 h at submission', () => {
    expect(dueState(created, at(0))).toEqual({ overdue: false, label: 'Due in 48 h' })
  })
  it('is due in 1 h at 47 h', () => {
    expect(dueState(created, at(47))).toEqual({ overdue: false, label: 'Due in 1 h' })
  })
  it('is overdue by 1 h at 49 h', () => {
    expect(dueState(created, at(49))).toEqual({ overdue: true, label: 'OVERDUE by 1 h' })
  })
  it('rounds the time left up and the time over down, never showing 0 h', () => {
    expect(dueState(created, at(47.9))).toEqual({ overdue: false, label: 'Due in 1 h' })
    expect(dueState(created, at(48))).toEqual({ overdue: true, label: 'OVERDUE by 1 h' })
    expect(dueState(created, at(51.5))).toEqual({ overdue: true, label: 'OVERDUE by 3 h' })
  })
})
