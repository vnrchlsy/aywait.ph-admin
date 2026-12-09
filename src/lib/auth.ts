import { connection } from 'next/server'
import { forbidden, redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'

/**
 * Admin-only gate. Signed out -> /login; signed in but not an admin -> 403 (forbidden.tsx).
 */
export async function requireAdmin(): Promise<{ userId: string }> {
  await connection()
  const supabase = await createServerSupabase()
  const { data } = await supabase.auth.getUser()
  if (!data.user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profile?.role !== 'admin') forbidden()

  return { userId: data.user.id }
}
