import 'server-only'
import nodemailer from 'nodemailer'
import { smtpEnv } from '@/lib/env'

export type MailMessage = { to: string; subject: string; text: string }

/** Sends one plain-text email over SMTP. Throws if SMTP is unconfigured or the send fails. */
export async function sendMail(msg: MailMessage): Promise<void> {
  const { host, port, user, pass, from } = smtpEnv()
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 10_000,
    ...(user && pass ? { auth: { user, pass } } : {}),
  })
  await transport.sendMail({ from, to: msg.to, subject: msg.subject, text: msg.text })
}
