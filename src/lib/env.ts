// Required environment variables, asserted when first read so a missing one fails loudly
// with its name instead of surfacing as `undefined` (e.g. `undefined/plate/X`).
// Each read is a literal `process.env.NAME` so Next.js can inline NEXT_PUBLIC_* vars in client code.

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing environment variable ${name}. Set it in .env.local or in the Vercel project settings.`)
  }
  return value
}

/** Public values (safe in client code). Present at build time. */
export function publicEnv() {
  return {
    supabaseUrl: required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: required('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    siteUrl: required('NEXT_PUBLIC_SITE_URL', process.env.NEXT_PUBLIC_SITE_URL),
    publicSiteUrl: required('NEXT_PUBLIC_PUBLIC_SITE_URL', process.env.NEXT_PUBLIC_PUBLIC_SITE_URL),
  }
}

/**
 * Server-only secret, asserted at first use. The admin app itself never needs it (do not set it on
 * the admin Vercel project); it exists for createAdminSupabase, which the app does not call.
 */
export function serverEnv() {
  return {
    supabaseServiceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY),
  }
}
