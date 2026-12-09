const MIN_SCALE = 0.72
const FULL_AT = 8
const MIN_AT = 12

/** Font scale for a plate value: 1 up to 8 characters, down to 0.72 at 12. Spaces are ignored. */
export function plateFontScale(value: string): number {
  const n = value.replace(/\s/g, '').length
  if (n <= FULL_AT) return 1
  if (n >= MIN_AT) return MIN_SCALE
  return 1 - ((1 - MIN_SCALE) * (n - FULL_AT)) / (MIN_AT - FULL_AT)
}
