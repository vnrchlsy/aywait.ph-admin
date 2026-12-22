import { describe, expect, it } from 'vitest'
import { otherReportsBySameReporter, type ReporterRow } from './sameReporter'

const row = (id: string, o: Partial<ReporterRow> = {}): ReporterRow => ({
  id, plate: 'ABC1234', submitted_by: 'u1', source_type: 'verified_booking', ...o,
})

describe('otherReportsBySameReporter', () => {
  it('counts only the same account on the same plate, never the report itself', () => {
    const all = [row('a'), row('b'), row('c', { submitted_by: 'u2' }), row('d', { plate: 'XYZ5678' })]
    expect(otherReportsBySameReporter(all[0], all)).toBe(1)
  })
  it('ignores public posts and deleted accounts', () => {
    const post = row('p', { source_type: 'public_post' })
    const gone = [row('x', { submitted_by: null }), row('y', { submitted_by: null })]
    expect(otherReportsBySameReporter(post, [post, row('a')])).toBe(0)
    expect(otherReportsBySameReporter(row('a'), [row('a'), post])).toBe(0)
    expect(otherReportsBySameReporter(gone[0], gone)).toBe(0)
  })
})
