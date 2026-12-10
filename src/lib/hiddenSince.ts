const FORMAT = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' })

/**
 * "Hidden since Dec 10, 2026, 12:30 AM" (Manila time) for a report a dispute is hiding, from
 * reports.contested_at; null for any other report.
 */
export function hiddenSince(contestedAt: string | null, status: string): string | null {
  if (status !== 'contested' || !contestedAt) return null
  const t = new Date(contestedAt)
  if (Number.isNaN(t.getTime())) return null
  return `Hidden since ${FORMAT.format(t)}`
}
