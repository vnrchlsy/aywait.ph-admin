import { Suspense } from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'

export default function AdminLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<p className="p-6 text-slate-600">Loading…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  )
}

async function Shell({ children }: { children: React.ReactNode }) {
  await requireAdmin()
  const supabase = await createServerSupabase()
  const [reports, reviews] = await Promise.all([
    supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('review_requests').select('id', { count: 'exact', head: true }).eq('status', 'open'),
  ])

  const links = [
    { href: '/', label: 'Queue', count: reports.count },
    { href: '/add', label: 'Add from post' },
    { href: '/reports', label: 'Reports' },
    { href: '/reviews', label: 'Review requests', count: reviews.count },
  ]

  return (
    <div className="min-h-screen">
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-4 px-4 py-3">
          <span className="font-bold">AyWait admin</span>
          <nav aria-label="Admin" className="flex flex-1 flex-wrap gap-4 text-sm">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-amber">
                {l.label}
                {l.count != null && <span className="ml-1 rounded bg-white/20 px-1.5 text-xs">{l.count}</span>}
              </Link>
            ))}
          </nav>
          <form action="/auth/signout" method="post">
            <button type="submit" className="rounded border border-white/40 px-2 py-1 text-sm hover:bg-white/10">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </div>
  )
}
