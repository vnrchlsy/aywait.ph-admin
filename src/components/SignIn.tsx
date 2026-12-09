'use client'

import { useState } from 'react'
import { createBrowserSupabase } from '@/lib/supabase/client'

export default function SignIn({ next = '/' }: { next?: string }) {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const devLogin = process.env.NEXT_PUBLIC_DEV_LOGIN === 'true'

  async function google() {
    setError(undefined)
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? window.location.origin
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
      <button
        type="button"
        onClick={google}
        className="w-full rounded-lg bg-amber-500 px-4 py-3 font-semibold text-slate-900 hover:bg-amber-400"
      >
        Continue with Google
      </button>
      {devLogin && (
        <form onSubmit={dev} className="space-y-2 rounded-lg border border-dashed border-slate-300 p-3">
          <h2 className="text-sm font-semibold text-slate-700">Dev sign-in</h2>
          <label className="block text-sm">
            Email
            <input name="email" type="email" required className="mt-1 w-full rounded border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm">
            Password
            <input name="password" type="password" required className="mt-1 w-full rounded border border-slate-300 px-3 py-2" />
          </label>
          <button type="submit" disabled={busy} className="rounded bg-slate-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            Sign in
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
