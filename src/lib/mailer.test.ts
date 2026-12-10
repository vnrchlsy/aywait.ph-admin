import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const sendMailMock = vi.fn()
const createTransportMock = vi.fn(() => ({ sendMail: sendMailMock }))
vi.mock('nodemailer', () => ({ default: { createTransport: (o: unknown) => (createTransportMock as (o: unknown) => unknown)(o) } }))

import { sendMail } from './mailer'

beforeEach(() => {
  vi.unstubAllEnvs()
  sendMailMock.mockReset()
  createTransportMock.mockClear()
})

describe('sendMail', () => {
  it('throws a clear error when SMTP is not configured', async () => {
    vi.stubEnv('SMTP_HOST', '')
    await expect(sendMail({ to: 'a@b.co', subject: 's', text: 't' })).rejects.toThrow('Missing environment variable SMTP_HOST')
    expect(sendMailMock).not.toHaveBeenCalled()
  })

  it('sends through the env transport without auth or TLS when no credentials are set', async () => {
    vi.stubEnv('SMTP_HOST', '127.0.0.1')
    vi.stubEnv('SMTP_PORT', '54325')
    vi.stubEnv('SMTP_USER', '')
    vi.stubEnv('SMTP_PASS', '')
    vi.stubEnv('SMTP_FROM', 'AyWait PH <no-reply@aywait.local>')
    sendMailMock.mockResolvedValue({})
    await sendMail({ to: 'a@b.co', subject: 's', text: 't' })
    expect(createTransportMock).toHaveBeenCalledWith({ host: '127.0.0.1', port: 54325, secure: false, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 10_000 })
    expect(sendMailMock).toHaveBeenCalledWith({ from: 'AyWait PH <no-reply@aywait.local>', to: 'a@b.co', subject: 's', text: 't' })
  })

  it('passes auth when credentials are set, and propagates send failures', async () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.com')
    vi.stubEnv('SMTP_PORT', '465')
    vi.stubEnv('SMTP_USER', 'u')
    vi.stubEnv('SMTP_PASS', 'p')
    vi.stubEnv('SMTP_FROM', 'x@example.com')
    sendMailMock.mockRejectedValue(new Error('boom'))
    await expect(sendMail({ to: 'a@b.co', subject: 's', text: 't' })).rejects.toThrow('boom')
    expect(createTransportMock).toHaveBeenCalledWith({ host: 'smtp.example.com', port: 465, secure: true, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 10_000, auth: { user: 'u', pass: 'p' } })
  })
})
