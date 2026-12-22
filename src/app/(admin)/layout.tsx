import { Suspense } from 'react'
import Link from 'next/link'
import { after } from 'next/server'
import { requireAdmin } from '@/lib/auth'
import { purgeOldProofs, supabaseEvidenceStore, supabaseProofStore } from '@/lib/proofPurge'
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
  // Purge-on-access: after any signed-in admin page is sent, delete proof photos of disputes and
  // booking screenshots of reports decided more than 28 days ago, with this moderator's own session (no service role). Runs after the
  // response, so it never slows the page, and never throws, so a failure never breaks it.
  after(async () => {
    await purgeOldProofs(supabaseProofStore(supabase), new Date())
    await purgeOldProofs(supabaseEvidenceStore(supabase), new Date())
  })
  const [reports, reviews] = await Promise.all([
    supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('review_requests').select('id', { count: 'exact', head: true }).eq('status', 'open'),
  ])

  const links = [
    { href: '/', label: 'Queue', count: reports.count },
    { href: '/reviews', label: 'Disputes', count: reviews.count },
    { href: '/reports', label: 'Reports' },
    { href: '/add', label: 'Add from post' },
  ]

  return (
    <div className="min-h-screen">
      <header>
        <div className="bg-[#111111] text-[#f2efe6]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1">
            <Link href="/" className="flex min-h-11 items-center gap-2">
              <span className="bg-sign px-2 py-1 font-mono text-base font-bold tracking-tight text-plate-ink">AYWAIT.PH</span>
              <span className="border-[3px] border-[#f2efe6] px-1.5 font-mono text-xs font-bold uppercase">Admin</span>
            </Link>
            <nav aria-label="Admin" className="flex flex-1 flex-wrap gap-x-4 text-sm font-black uppercase tracking-wide">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center hover:underline">
                  {l.label}
                  {l.count != null && (
                    <span className="ml-1.5 border-2 border-[#f2efe6] px-1.5 font-mono text-xs font-bold">{l.count}</span>
                  )}
                </Link>
              ))}
            </nav>
            <form action="/auth/signout" method="post">
              <button type="submit" className="inline-flex min-h-11 items-center text-sm font-black uppercase tracking-wide hover:underline">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <div aria-hidden="true" className="hazard" />
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </div>
  )
}
