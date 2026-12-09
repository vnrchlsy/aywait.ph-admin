// Must stay identical to the backend normalize_plate() rule and the admin app copy.
// Keeps only A-Z and 0-9 after uppercasing; a valid plate is 3-8 chars.
export function normalizePlate(input: string): string | null {
  const plate = input.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  return /^[A-Z0-9]{3,8}$/.test(plate) ? plate : null
}
