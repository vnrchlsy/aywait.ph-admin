import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
const sendMail = vi.fn()
// review_requests -> report_id, reports -> plate_display (the plate as shown, for the email)
const lookups: Record<string, { data: unknown; error: unknown }> = {}
const from = vi.fn((table: string) => {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => lookups[table] ?? { data: null, error: null } }
  return q
})
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/lib/auth', () => ({ requireAdmin: vi.fn(async () => ({ userId: 'admin-1' })) }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: vi.fn(async () => ({ rpc, from })) }))
vi.mock('@/lib/mailer', () => ({ sendMail: (m: unknown) => sendMail(m) }))

import { resolveDispute } from './actions'

const ID = '7d3f2c1e-0b8a-4f5e-9c2d-1a2b3c4d5e6f'
const row = (over: Record<string, unknown> = {}) => ({
  data: [{ contact_email: 'owner@example.com', plate: 'ABC1234', outcome: 'reject', report_moved: true, ...over }],
  error: null,
})

beforeEach(() => {
  rpc.mockReset()
  sendMail.mockReset()
  lookups.review_requests = { data: { report_id: 'r1' }, error: null }
  lookups.reports = { data: { plate_display: 'ABC 1234' }, error: null }
})

describe('resolveDispute', () => {
  it('calls resolve_dispute with the trimmed note and emails the disputer when the report moved', async () => {
    rpc.mockResolvedValue(row())
    sendMail.mockResolvedValue(undefined)
    await expect(resolveDispute(ID, 'reject', '  Booking matches.  ')).resolves.toEqual({
      ok: true,
      outcome: 'reject',
      reportMoved: true,
      emailed: true,
    })
    expect(rpc).toHaveBeenCalledWith('resolve_dispute', { p_id: ID, p_outcome: 'reject', p_note: 'Booking matches.' })
    expect(sendMail).toHaveBeenCalledTimes(1)
    const mail = sendMail.mock.calls[0][0] as { to: string; subject: string; text: string }
    expect(mail.to).toBe('owner@example.com')
    expect(mail.subject).toBe('Your AyWait dispute about ABC 1234')
    expect(mail.text).toContain('stays up')
    expect(mail.text).toContain('Reason: Booking matches.')
  })

  it('passes no note when the note is blank', async () => {
    rpc.mockResolvedValue(row({ outcome: 'uphold' }))
    sendMail.mockResolvedValue(undefined)
    await resolveDispute(ID, 'uphold', '   ')
    expect(rpc).toHaveBeenCalledWith('resolve_dispute', { p_id: ID, p_outcome: 'uphold', p_note: undefined })
    expect((sendMail.mock.calls[0][0] as { text: string }).text).toContain('has been removed')
  })

  it('falls back to the stored plate when the display form cannot be read', async () => {
    lookups.reports = { data: null, error: { message: 'boom' } }
    rpc.mockResolvedValue(row())
    sendMail.mockResolvedValue(undefined)
    await resolveDispute(ID, 'reject')
    expect((sendMail.mock.calls[0][0] as { subject: string }).subject).toBe('Your AyWait dispute about ABC1234')
  })

  it('sends nothing when the report did not move (changed meanwhile, or an older plate-level request)', async () => {
    rpc.mockResolvedValue(row({ report_moved: false }))
    await expect(resolveDispute(ID, 'reject')).resolves.toEqual({ ok: true, outcome: 'reject', reportMoved: false, emailed: false })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('keeps the decision when the email fails, and logs without the address', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockResolvedValue(row())
    sendMail.mockRejectedValue(Object.assign(new Error('550 rejected <owner@example.com>'), { code: 'EENVELOPE' }))
    await expect(resolveDispute(ID, 'reject')).resolves.toEqual({ ok: true, outcome: 'reject', reportMoved: true, emailed: false })
    expect(log).toHaveBeenCalled()
    expect(JSON.stringify(log.mock.calls)).not.toContain('owner@example.com')
    log.mockRestore()
  })

  it('says "Already resolved." for a dispute that is no longer open, and sends nothing', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'P0001', message: 'dispute_not_open' } })
    await expect(resolveDispute(ID, 'reject')).resolves.toEqual({ ok: false, error: 'Already resolved.', closed: true })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('reports other database errors without closing the card', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'forbidden' } })
    await expect(resolveDispute(ID, 'uphold')).resolves.toEqual({ ok: false, error: 'Could not resolve the dispute. Try again.' })
    log.mockRestore()
  })

  it('refuses bad input before touching the database', async () => {
    await expect(resolveDispute('not-a-uuid', 'reject')).resolves.toEqual({ ok: false, error: 'Invalid request.' })
    await expect(resolveDispute(ID, 'keep' as 'reject')).resolves.toEqual({ ok: false, error: 'Invalid request.' })
    await expect(resolveDispute(ID, 'reject', 'x'.repeat(501))).resolves.toEqual({
      ok: false,
      error: 'Note must be 500 characters or fewer.',
    })
    expect(rpc).not.toHaveBeenCalled()
  })
})
