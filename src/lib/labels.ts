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
