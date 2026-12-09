// Contact emails come from the public form and are untrusted. Only build a mailto: link
// for a plain local@domain.tld address, so no extra headers or body can be injected.
const SIMPLE_EMAIL = /^[A-Za-z0-9._+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/

export function safeMailto(email: string): string | null {
  if (typeof email !== 'string') return null
  const value = email.trim()
  if (value.length === 0 || value.length > 254) return null
  if (/[\s?&#%,;<>"]/.test(value)) return null
  if (value.split('@').length !== 2) return null
  if (!SIMPLE_EMAIL.test(value)) return null
  return `mailto:${value}`
}
