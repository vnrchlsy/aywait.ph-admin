import { afterEach, describe, expect, it, vi } from 'vitest'
import { publicEnv, serverEnv } from './env'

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
