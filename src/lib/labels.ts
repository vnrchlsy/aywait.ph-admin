import type { Database } from './database.types'

export type Platform = Database['public']['Enums']['platform']
export type ReportCategory = Database['public']['Enums']['report_category']
export type SourceType = Database['public']['Enums']['source_type']

export const PLATFORM_LABELS: Record<Platform, string> = {
  move_it: 'Move It',
  angkas: 'Angkas',
  joyride: 'JoyRide',
  grab: 'Grab',
  green_gsm: 'Green GSM',
  other: 'Other',
}

export const CATEGORY_LABELS: Record<ReportCategory, string> = {
  harassment: 'Harassment',
  reckless_driving: 'Reckless driving',
  route_deviation: 'Route deviation',
  unsafe_gear: 'Unsafe gear',
  overcharging: 'Overcharging',
  other: 'Other',
}

export const SOURCE_LABELS: Record<SourceType, string> = {
  verified_booking: 'Verified booking',
  public_post: 'From a public post',
}

export type ReviewReason = Database['public']['Enums']['review_reason']

/** The public dispute form's labels, plus two values only older rows carry. */
export const DISPUTE_REASON_LABELS: Record<ReviewReason, string> = {
  new_owner: 'Vehicle was recently transferred / new owner or driver',
  wrong_plate: 'Incident did not occur / mistaken plate number',
  cleared_by_platform: 'Matter was investigated and cleared by the TNVS platform',
  unredacted_pii: 'Entry contains unredacted personal information (name, face, or contact details)',
  other: 'Other privacy or accuracy concern',
  borrowed_vehicle: 'Different rider was borrowing or renting the vehicle (older request)',
  false_report: 'The report is false (older request)',
}
