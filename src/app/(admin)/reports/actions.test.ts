import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpc = vi.fn()
const sendMail = vi.fn()
const revalidatePath = vi.fn()
// reports -> status + plate_display (already removed? the plate as shown, for the email)
let report: { data: unknown; error: unknown } = { data: null, error: null }
const from = vi.fn(() => {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => report }
  return q
})
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => revalidatePath(...a) }))
vi.mock('@/lib/auth', () => ({ requireAdmin: vi.fn(async () => ({ userId: 'admin-1' })) }))
vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: vi.fn(async () => ({ rpc, from })) }))
vi.mock('@/lib/mailer', () => ({ sendMail: (m: unknown) => sendMail(m) }))

import { removeReport } from './actions'

const ID = '7d3f2c1e-0b8a-4f5e-9c2d-1a2b3c4d5e6f'

beforeEach(() => {
  rpc.mockReset()
  sendMail.mockReset()
  revalidatePath.mockReset()
  report = { data: { status: 'contested', plate_display: 'ABC 1234' }, error: null }
})

describe('removeReport', () => {
  it('removes the report and emails each closed dispute the upheld outcome', async () => {
    rpc.mockResolvedValue({ data: [{ contact_email: 'owner@example.com', plate: 'ABC1234' }], error: null })
    sendMail.mockResolvedValue(undefined)
    await expect(removeReport(ID, '  Shows a face  ')).resolves.toEqual({ ok: true, disputesClosed: 1, emailed: 1 })
    expect(rpc).toHaveBeenCalledWith('remove_report', { p_id: ID, p_note: 'Shows a face' })
    expect(sendMail).toHaveBeenCalledTimes(1)
    const mail = sendMail.mock.calls[0][0] as { to: string; subject: string; text: string }
    expect(mail.to).toBe('owner@example.com')
    expect(mail.subject).toBe('Your AyWait dispute about ABC 1234')
    expect(mail.text).toContain('the report has been removed')
    expect(mail.text).not.toContain('Shows a face') // the moderator's note is never emailed on uphold
    expect(revalidatePath).toHaveBeenCalledWith('/reviews')
  })

  it('sends no email when no dispute was open', async () => {
    report = { data: { status: 'verified', plate_display: 'ABC 1234' }, error: null }
    rpc.mockResolvedValue({ data: [], error: null })
    await expect(removeReport(ID)).resolves.toEqual({ ok: true, disputesClosed: 0, emailed: 0 })
    expect(rpc).toHaveBeenCalledWith('remove_report', { p_id: ID, p_note: undefined })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('keeps the removal when the email fails, and never logs the address', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockResolvedValue({ data: [{ contact_email: 'owner@example.com', plate: 'ABC1234' }], error: null })
    sendMail.mockRejectedValue(Object.assign(new Error('connect ECONNREFUSED owner@example.com'), { code: 'ESOCKET' }))
    await expect(removeReport(ID)).resolves.toEqual({ ok: true, disputesClosed: 1, emailed: 0 })
    expect(JSON.stringify(error.mock.calls)).not.toContain('owner@example.com')
    expect(error).toHaveBeenCalledWith('removeReport: outcome email not sent:', 'ESOCKET')
    error.mockRestore()
  })

  it('falls back to the stored plate when the display form is missing', async () => {
    report = { data: { status: 'verified', plate_display: null }, error: null }
    rpc.mockResolvedValue({ data: [{ contact_email: 'owner@example.com', plate: 'ABC1234' }], error: null })
    sendMail.mockResolvedValue(undefined)
    await removeReport(ID)
    expect((sendMail.mock.calls[0][0] as { subject: string }).subject).toBe('Your AyWait dispute about ABC1234')
  })

  it('says so for a report that is already removed or unknown, without calling the database function', async () => {
    report = { data: { status: 'archived', plate_display: 'ABC 1234' }, error: null }
    await expect(removeReport(ID)).resolves.toEqual({ ok: false, error: 'Already removed.' })
    report = { data: null, error: null }
    await expect(removeReport(ID)).resolves.toEqual({ ok: false, error: 'Report not found.' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('checks the error before revalidating, and sends nothing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'forbidden' } })
    await expect(removeReport(ID)).resolves.toEqual({ ok: false, error: 'Could not remove the report. Try again.' })
    expect(revalidatePath).not.toHaveBeenCalled()
    expect(sendMail).not.toHaveBeenCalled()
    error.mockRestore()
  })

  it('refuses an id that is not a uuid', async () => {
    await expect(removeReport('nope')).resolves.toEqual({ ok: false, error: 'Invalid request.' })
    expect(rpc).not.toHaveBeenCalled()
  })
})
