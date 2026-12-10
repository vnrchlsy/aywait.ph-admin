import { describe, expect, it } from 'vitest'
import { outcomeEmail } from './outcomeEmail'

describe('outcomeEmail', () => {
  it('reject: the report stays up, with the note as the reason', () => {
    const m = outcomeEmail({ plate: 'ABC 1234', outcome: 'reject', note: 'The booking record matches this plate.' })
    expect(m.subject).toBe('Your AyWait dispute about ABC 1234')
    expect(m.text).toContain('We reviewed your dispute about ABC 1234 and the report stays up.')
    expect(m.text).toContain('Reason: The booking record matches this plate.')
  })

  it('reject without a note has no reason line', () => {
    const m = outcomeEmail({ plate: 'ABC 1234', outcome: 'reject' })
    expect(m.text).toContain('the report stays up')
    expect(m.text).not.toContain('Reason:')
    expect(outcomeEmail({ plate: 'ABC 1234', outcome: 'reject', note: '   ' }).text).not.toContain('Reason:')
  })

  it('uphold: the report has been removed, and the note is never included', () => {
    const m = outcomeEmail({ plate: 'XYZ 5678', outcome: 'uphold', note: 'Internal: plate misread.' })
    expect(m.subject).toBe('Your AyWait dispute about XYZ 5678')
    expect(m.text).toContain('We reviewed your dispute about XYZ 5678 and the report has been removed.')
    expect(m.text).not.toContain('plate misread')
    expect(m.text).not.toContain('Reason:')
  })

  it('stays neutral: no verdict words about the driver', () => {
    for (const outcome of ['uphold', 'reject'] as const) {
      const { subject, text } = outcomeEmail({ plate: 'ABC 1234', outcome })
      expect(`${subject} ${text}`).not.toMatch(/safe|clean record|guilty|innocent|sorry/i)
    }
  })
})
