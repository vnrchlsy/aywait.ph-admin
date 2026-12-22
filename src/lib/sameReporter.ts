export type ReporterRow = { id: string; plate: string; submitted_by: string | null; source_type: string }

/**
 * How many other passenger reports on the same plate came from the same account. Posts added by a
 * moderator don't count: they all carry the moderator's id.
 */
export function otherReportsBySameReporter(report: ReporterRow, all: ReporterRow[]): number {
  if (!report.submitted_by || report.source_type !== 'verified_booking') return 0
  return all.filter(
    (r) =>
      r.id !== report.id &&
      r.source_type === 'verified_booking' &&
      r.submitted_by === report.submitted_by &&
      r.plate === report.plate,
  ).length
}
