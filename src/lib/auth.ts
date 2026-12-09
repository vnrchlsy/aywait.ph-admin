import { connection } from 'next/server'
import { forbidden, redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'

// Rule R15: every page data component and server action must call requireAdmin()
// itself. The (admin) layout gate alone is not enough (actions and streamed pages
// do not pass through it).

/**
 * Admin-only gate. Signed out -> redirect to /login. Signed in but not an admin ->
 * forbidden() renders the "No access" page; because the layout streams, the HTTP
 * status may still be 200, but no admin data is rendered. RLS is the real guard.
 */
export async function requireAdmin(): Promise<{ userId: string }> {
  await connection()
  const supabase = await createServerSupabase()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle()
  if (error) throw new Error(`requireAdmin: profile lookup failed: ${error.message}`)
  if (profile?.role !== 'admin') forbidden()

  return { userId: data.user.id }
}
