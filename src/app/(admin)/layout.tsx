import { Suspense } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui'
import { requireAdmin } from '@/lib/auth'
import { createServerSupabase } from '@/lib/supabase/server'

export default function AdminLayout({ children }: LayoutProps<'/'>) {
  return (
    <Suspense fallback={<p className="p-6 text-muted">Loading…</p>}>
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
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1">
          <Link href="/" className="flex min-h-11 items-center gap-2">
            <span className="text-xl font-black tracking-tight">AyWait</span>
            <span className="rounded bg-sun px-1.5 py-0.5 text-xs font-black text-navy">PH</span>
            <span className="text-sm font-bold text-white/80">admin</span>
          </Link>
          <nav aria-label="Admin" className="flex flex-1 flex-wrap gap-x-4 text-sm font-bold">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center text-white/80 hover:text-white">
                {l.label}
                {l.count != null && (
                  <span className="ml-1.5 rounded bg-blue px-1.5 text-xs font-black text-white dark:text-plate-ink">{l.count}</span>
                )}
              </Link>
            ))}
          </nav>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" className="border-white/40! text-white! hover:bg-white/10">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  )
}
