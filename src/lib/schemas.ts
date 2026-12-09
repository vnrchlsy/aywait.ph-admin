import { z } from 'zod'
import { normalizePlate } from '@/lib/plate'
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/lib/labels'

const platforms = Object.keys(PLATFORM_LABELS) as [keyof typeof PLATFORM_LABELS, ...(keyof typeof PLATFORM_LABELS)[]]
const categories = Object.keys(CATEGORY_LABELS) as [keyof typeof CATEGORY_LABELS, ...(keyof typeof CATEGORY_LABELS)[]]

// Mirrors the source_site enum in the database.
export const SOURCE_SITES = ['facebook', 'tiktok', 'reddit', 'other'] as const
export const SOURCE_SITE_LABELS: Record<(typeof SOURCE_SITES)[number], string> = {
  facebook: 'Facebook',
  tiktok: 'TikTok',
  reddit: 'Reddit',
  other: 'Other',
}

export function manilaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

function isRealDate(v: string): boolean {
  const [y, m, d] = v.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

function isHttpsUrl(v: string): boolean {
  if (!v.startsWith('https://')) return false
  try {
    return new URL(v).protocol === 'https:'
  } catch {
    return false
  }
}

const sourceFieldsShape = {
  sourceSite: z.enum(SOURCE_SITES, { error: 'Choose the site the post is on' }),
  sourceUrl: z
    .string({ error: 'Enter the post link' })
    .trim()
    .min(1, { error: 'Enter the post link' })
    .max(500, { error: 'Link must be 500 characters or fewer' })
    .refine(isHttpsUrl, { error: 'Enter a valid https:// link' }),
}

// Field rules shared by "add from post" and "edit report".
const reportFieldsShape = {
  platform: z.enum(platforms, { error: 'Choose the app' }),
  plate: z
    .string()
    .max(12, { error: 'Enter a valid plate number' })
    .refine((v) => normalizePlate(v) !== null, { error: 'Enter a valid plate number' }),
  incidentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Enter the date of the incident' })
    .refine(isRealDate, { error: 'Enter a valid date' })
    .refine((v) => v >= '2020-01-01', { error: "Date can't be before 2020" })
    .refine((v) => v <= manilaToday(), { error: "Date can't be in the future" }),
  incidentTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, { error: 'Enter a valid time' })
    .or(z.literal(''))
    .nullish(),
  categories: z.array(z.enum(categories)).min(1, { error: 'Choose at least one category' }),
  area: z.string().trim().max(80, { error: 'Area must be 80 characters or fewer' }).nullish(),
  summary: z
    .string()
    .trim()
    .min(1, { error: 'Describe what happened' })
    .max(500, { error: 'Summary must be 500 characters or fewer' }),
}

// Reports without a source link (verified bookings) are edited with this one.
export const reportFieldsSchema = z.object(reportFieldsShape)

export const postReportSchema = z.object({ ...sourceFieldsShape, ...reportFieldsShape })

export type PostReportInput = z.infer<typeof postReportSchema>
