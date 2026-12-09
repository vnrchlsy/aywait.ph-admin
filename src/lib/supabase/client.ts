import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'
import { publicEnv } from '@/lib/env'

export function createBrowserSupabase() {
  const { supabaseUrl, supabaseAnonKey } = publicEnv()
  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey)
}
