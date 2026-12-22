import { describe, it, expect } from 'vitest'
import { postReportSchema } from './schemas'

const valid = {
  sourceSite: 'tiktok',
  sourceUrl: 'https://www.tiktok.com/@x/video/1',
  plate: 'lmn-456',
  platform: 'angkas',
  incidentDate: '2026-01-15',
  incidentTime: '',
  area: '',
  categories: ['harassment'],
  summary: 'Driver was rude.',
}

describe('postReportSchema', () => {
  it('accepts a valid https TikTok URL', () => {
    expect(postReportSchema.safeParse(valid).success).toBe(true)
  })
  it('accepts an empty summary', () => {
    expect(postReportSchema.safeParse({ ...valid, summary: '' }).success).toBe(true)
  })
  it('trims the URL', () => {
    const r = postReportSchema.safeParse({ ...valid, sourceUrl: '  https://www.tiktok.com/@x/video/1  ' })
    expect(r.success && r.data.sourceUrl).toBe('https://www.tiktok.com/@x/video/1')
  })
  it.each(['javascript:alert(1)', 'http://example.com', 'data:text/html,hi', 'https://', 'not a url', ''])(
    'rejects URL %j',
    (sourceUrl) => {
      const r = postReportSchema.safeParse({ ...valid, sourceUrl })
      expect(r.success).toBe(false)
      if (!r.success) expect(r.error.issues[0].path[0]).toBe('sourceUrl')
    },
  )
  it('rejects a missing URL', () => {
    const { sourceUrl: _omit, ...rest } = valid
    void _omit
    expect(postReportSchema.safeParse(rest).success).toBe(false)
  })
  it('rejects URLs over 500 chars', () => {
    expect(postReportSchema.safeParse({ ...valid, sourceUrl: 'https://a.com/' + 'x'.repeat(490) }).success).toBe(false)
  })
  it('rejects an unknown source site', () => {
    expect(postReportSchema.safeParse({ ...valid, sourceSite: 'twitter' }).success).toBe(false)
  })
  it('rejects bad plate, future/old/fake dates, empty categories, long area/summary', () => {
    expect(postReportSchema.safeParse({ ...valid, plate: '!!' }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, incidentDate: '2999-01-01' }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, incidentDate: '2019-12-31' }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, incidentDate: '2026-02-30' }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, categories: [] }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, area: 'x'.repeat(81) }).success).toBe(false)
    expect(postReportSchema.safeParse({ ...valid, summary: 'x'.repeat(501) }).success).toBe(false)
  })
})
