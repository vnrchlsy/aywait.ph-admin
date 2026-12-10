const HOUR = 3_600_000

/** Disputes are answered within 48 hours of submission. Nothing happens automatically at 48 h. */
export const DISPUTE_DUE_HOURS = 48

/**
 * Countdown badge for an open dispute: "Due in 5 h" before the 48-hour mark (time left rounded up),
 * "OVERDUE by 3 h" from it (time over rounded down, at least 1 h). Overdue is in the text, not only colour.
 */
export function dueState(createdAt: Date, now: Date): { overdue: boolean; label: string } {
  const left = (createdAt.getTime() + DISPUTE_DUE_HOURS * HOUR - now.getTime()) / HOUR
  if (left > 0) return { overdue: false, label: `Due in ${Math.ceil(left)} h` }
  return { overdue: true, label: `OVERDUE by ${Math.max(1, Math.floor(-left))} h` }
}
