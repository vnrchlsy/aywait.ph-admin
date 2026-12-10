import { afterEach, describe, expect, it, vi } from 'vitest'
import { publicEnv, serverEnv, smtpEnv } from './env'

afterEach(() => vi.unstubAllEnvs())

function stubPublic() {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321')
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3001')
  vi.stubEnv('NEXT_PUBLIC_PUBLIC_SITE_URL', 'http://localhost:3000')
}

describe('publicEnv', () => {
  it('returns the public values', () => {
    stubPublic()
    expect(publicEnv()).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      supabaseAnonKey: 'anon',
      siteUrl: 'http://localhost:3001',
      publicSiteUrl: 'http://localhost:3000',
    })
  })
  it.each(['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_PUBLIC_SITE_URL'])(
    'throws naming %s when it is missing',
    (name) => {
      stubPublic()
      vi.stubEnv(name, '')
      expect(() => publicEnv()).toThrow(`Missing environment variable ${name}`)
    },
  )
})

describe('serverEnv', () => {
  it('returns the service role key', () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service')
    expect(serverEnv()).toEqual({ supabaseServiceRoleKey: 'service' })
  })
  it('throws naming SUPABASE_SERVICE_ROLE_KEY when it is missing', () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    expect(() => serverEnv()).toThrow('Missing environment variable SUPABASE_SERVICE_ROLE_KEY')
  })
})

describe('smtpEnv', () => {
  function stubSmtp() {
    vi.stubEnv('SMTP_HOST', '127.0.0.1')
    vi.stubEnv('SMTP_PORT', '54325')
    vi.stubEnv('SMTP_USER', '')
    vi.stubEnv('SMTP_PASS', '')
    vi.stubEnv('SMTP_FROM', 'AyWait PH <no-reply@aywait.local>')
  }
  it('returns the settings, with blank auth as undefined', () => {
    stubSmtp()
    expect(smtpEnv()).toEqual({
      host: '127.0.0.1',
      port: 54325,
      user: undefined,
      pass: undefined,
      from: 'AyWait PH <no-reply@aywait.local>',
    })
  })
  it.each(['SMTP_HOST', 'SMTP_PORT', 'SMTP_FROM'])('throws naming %s when it is missing', (name) => {
    stubSmtp()
    vi.stubEnv(name, '')
    expect(() => smtpEnv()).toThrow(`Missing environment variable ${name}`)
  })
})
