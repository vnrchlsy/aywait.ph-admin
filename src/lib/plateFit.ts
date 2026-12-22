const MIN_SCALE = 0.72
const FULL_AT = 8
const MIN_AT = 12
const SPACE_WEIGHT = 0.5
const WIDE_WEIGHT = 1.5

/** Visual width of a plate in "characters": spaces count half, wide glyphs (W, M) count 1.5. */
function plateWeight(value: string): number {
  let w = 0
  for (const ch of value) {
    if (/\s/.test(ch)) w += SPACE_WEIGHT
    else if (ch === 'W' || ch === 'M' || ch === 'w' || ch === 'm') w += WIDE_WEIGHT
    else w += 1
  }
  return w
}

/** Font scale for a plate value: 1 up to 8 characters of width, down to 0.72 at 12, then smaller still. */
export function plateFontScale(value: string): number {
  const n = plateWeight(value)
  if (n <= FULL_AT) return 1
  // Longer values (15-digit temporary plates) keep the width of 12 characters.
  if (n >= MIN_AT) return MIN_SCALE * (MIN_AT / n)
  return 1 - ((1 - MIN_SCALE) * (n - FULL_AT)) / (MIN_AT - FULL_AT)
}
