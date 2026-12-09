'use client'

import { useState } from 'react'
import { Button } from '@/components/ui'
import { publicEnv } from '@/lib/env'
import { createBrowserSupabase } from '@/lib/supabase/client'

export default function SignIn({ next = '/' }: { next?: string }) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const devLogin = process.env.NEXT_PUBLIC_DEV_LOGIN === 'true'

  async function google() {
    setError(undefined)
    const { siteUrl } = publicEnv()
    const { error } = await createBrowserSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${siteUrl}/auth/callback?next=${encodeURIComponent(next)}` },
    })
    if (error) setError("Couldn't sign in. Try again.")
  }

  async function dev(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(undefined)
    setBusy(true)
    const fd = new FormData(e.currentTarget)
    const { error } = await createBrowserSupabase().auth.signInWithPassword({
      email: String(fd.get('email')),
      password: String(fd.get('password')),
    })
    if (error) {
      setBusy(false)
      setError("Couldn't sign in. Try again.")
      return
    }
    window.location.assign(next)
  }

  return (
    <div className="space-y-4">
      <Button type="button" variant="primary" onClick={google} className="w-full">
        Continue with Google
      </Button>
      {devLogin && (
        <form onSubmit={dev} className="space-y-2 rounded-lg border border-dashed border-line p-3">
          <h2 className="text-sm font-bold text-muted">Dev sign-in</h2>
          <label className="block text-sm">
            Email
            <input name="email" type="email" required className="mt-1 w-full min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-ink" />
          </label>
          <label className="block text-sm">
            Password
            <input name="password" type="password" required className="mt-1 w-full min-h-11 rounded-lg border border-line bg-surface px-3 py-2 text-ink" />
          </label>
          <Button type="submit" variant="primary" disabled={busy}>
            Sign in
          </Button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </div>
  )
}
