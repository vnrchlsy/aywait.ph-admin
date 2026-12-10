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
 * Server-only secret, asserted at first use. Used only by createAdminSupabase, which the app calls for
 * one job: deleting dispute proof photos 30 days after a decision (the bucket allows no admin delete).
 * Every other query runs as the signed-in moderator under RLS.
 */
export function serverEnv() {
  return {
    supabaseServiceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY),
  }
}

/** SMTP settings. Asserted only when mail is actually sent, so pages that never send mail don't need them. */
export function smtpEnv() {
  return {
    host: required('SMTP_HOST', process.env.SMTP_HOST),
    port: Number(required('SMTP_PORT', process.env.SMTP_PORT)),
    user: process.env.SMTP_USER || undefined,
    pass: process.env.SMTP_PASS || undefined,
    from: required('SMTP_FROM', process.env.SMTP_FROM),
  }
}
