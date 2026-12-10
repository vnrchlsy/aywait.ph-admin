export type DisputeOutcome = 'uphold' | 'reject'

/**
 * The short, neutral email the disputer gets once a moderator decides. Only the plate and the outcome;
 * the moderator's note is included on Reject only (it explains why the report stays up).
 */
export function outcomeEmail(o: { plate: string; outcome: DisputeOutcome; note?: string }): { subject: string; text: string } {
  const note = o.note?.trim()
  const lines =
    o.outcome === 'reject'
      ? [`We reviewed your dispute about ${o.plate} and the report stays up.`, ...(note ? [`Reason: ${note}`] : [])]
      : [`We reviewed your dispute about ${o.plate} and the report has been removed.`]
  return {
    subject: `Your AyWait dispute about ${o.plate}`,
    text: [...lines, '', 'This is an automated message from AyWait PH. Replies are not read.'].join('\n'),
  }
}
