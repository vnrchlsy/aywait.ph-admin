import type { Database } from './database.types'

export type Platform = Database['public']['Enums']['platform']
export type ReportCategory = Database['public']['Enums']['report_category']
export type SourceType = Database['public']['Enums']['source_type']

export const PLATFORM_LABELS: Record<Platform, string> = {
  move_it: 'Move It',
  angkas: 'Angkas',
  joyride: 'JoyRide',
  grab: 'Grab',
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

/** The public dispute form's labels, plus the two legacy values older rows may carry. */
export const DISPUTE_REASON_LABELS: Record<ReviewReason, string> = {
  new_owner: 'New vehicle owner / recently bought or transferred',
  borrowed_vehicle: 'Different rider was borrowing or renting the vehicle',
  cleared_by_platform: 'Cleared or dismissed by Grab / Angkas / Move It / JoyRide',
  wrong_plate: 'Incorrect plate number / mistaken identity',
  unredacted_pii: 'Contains unredacted personal info (face, name, phone number)',
  false_report: 'The report is false (older request)',
  other: 'Other (older request)',
}
