import { test, expect, type Page, type APIRequestContext } from '@playwright/test'
import {
  backdateDispute,
  cleanPlates,
  mailsTo,
  PNG,
  proofExists,
  publicSummaries,
  readEnv,
  seedDispute,
  seedVerifiedReport,
  serviceRows,
  servicePatch,
  SUPABASE_URL,
  serviceHeaders,
  uploadProof,
} from './rest'

// The Disputes queue (/reviews): open disputes, overdue first then oldest, each resolved by Uphold or
// Reject through resolve_dispute, with a neutral outcome email to the disputer (read from Mailpit).

const PUBLIC_SITE = 'http://localhost:3000'

// One plate per dispute: a plate allows one dispute per 30 days.
const P = {
  listed: 'DSA2001',
  overdue: 'DSA2002',
  reject: 'DSA2003',
  uphold: 'DSA2004',
  twice: 'DSA2005',
  proof: 'DSA2006',
  purge: 'DSA2007',
  purgeMissing: 'DSA2008',
}
const LEGACY = 'MIS123'
let seq = 0
const newEmail = (tag: string) => `a2-${tag}-${Date.now()}-${seq++}@dispute.test`

async function signIn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Email').fill('admin@aywait.test')
  await page.getByLabel('Password').fill(readEnv('../aywait.ph-backend/.env', 'DEV_USER_PASSWORD'))
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible()
}

async function openDisputes(page: Page) {
  await page.goto('/reviews')
  await expect(page.getByRole('heading', { name: 'Disputes', level: 1 })).toBeVisible()
  await expect(page.getByText('Loading…')).toHaveCount(0)
}

const card = (page: Page, plate: string) => page.getByRole('article', { name: `Dispute about ${plate}` })

async function seed(request: APIRequestContext, plate: string, reason: string, proofPath?: string) {
  const summary = `Disputed report for ${plate}.`
  const reportId = await seedVerifiedReport(request, plate, summary)
  const email = newEmail(plate.toLowerCase())
  if (proofPath) await uploadProof(request, proofPath)
  const id = await seedDispute(request, { reportId, email, reason, proofPath })
  return { reportId, summary, email, id }
}

test.afterAll(async ({ request }) => {
  await cleanPlates(request, [...Object.values(P), LEGACY])
})

test('Disputes lists each open dispute with its reason and due badge; overdue comes first', async ({ page, request }) => {
  const listed = await seed(request, P.listed, 'borrowed_vehicle')
  const overdue = await seed(request, P.overdue, 'new_owner')
  await backdateDispute(request, overdue.id, 49)

  await signIn(page)
  await expect(page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: /Disputes/ })).toBeVisible()
  await openDisputes(page)

  const first = page.getByRole('article').first()
  await expect(first).toHaveAccessibleName(`Dispute about ${P.overdue}`)
  await expect(first.getByTestId('due-badge')).toHaveText(/OVERDUE by 1 h/)
  await expect(first).toContainText('Vehicle was recently transferred / new owner or driver')

  const item = card(page, P.listed)
  await expect(item.getByTestId('due-badge')).toHaveText(/^Due in 4[78] h$/)
  await expect(item).toContainText('Different rider was borrowing or renting the vehicle')
  await expect(item).toContainText(listed.summary)
  await expect(item.locator('[data-status="contested"]')).toHaveText(/CONTESTED/)
  await expect(item.getByRole('link', { name: P.listed, exact: true })).toHaveAttribute('href', `${PUBLIC_SITE}/plate/${P.listed}`)
  await expect(item.getByRole('link', { name: listed.email })).toHaveAttribute('href', `mailto:${listed.email}`)
  await expect(item).toContainText('No proof image')
  await expect(item.getByRole('button', { name: 'Uphold dispute' })).toBeVisible()
  await expect(item.getByRole('button', { name: 'Reject dispute' })).toBeVisible()

  // Keyboard: focus moves to the confirm question, then the note; Cancel returns it to the action button
  // and leaves the dispute untouched.
  const reject = item.getByRole('button', { name: 'Reject dispute' })
  await reject.focus()
  await page.keyboard.press('Enter')
  await expect(item.getByText('Reject this dispute?')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(item.getByLabel(/Sent to the disputer in the email/)).toBeFocused()
  await item.getByRole('button', { name: 'Cancel' }).focus()
  await page.keyboard.press('Enter')
  await expect(reject).toBeFocused()

  const uphold = item.getByRole('button', { name: 'Uphold dispute' })
  await uphold.focus()
  await page.keyboard.press('Enter')
  await expect(item.getByText('Uphold this dispute?')).toBeFocused()
  await item.getByRole('button', { name: 'Cancel' }).click()
  await expect(uphold).toBeFocused()
  const [row] = await serviceRows(request, `review_requests?id=eq.${listed.id}&select=status`)
  expect(row.status).toBe('open')
})

test('Reject puts the report back on the public plate and emails the disputer that it stays up', async ({ page, request }) => {
  const d = await seed(request, P.reject, 'wrong_plate')
  expect(await publicSummaries(request, P.reject)).toEqual([])

  await signIn(page)
  await openDisputes(page)
  const item = card(page, P.reject)
  await item.getByRole('button', { name: 'Reject dispute' }).click()
  await expect(item).toContainText('Reject this dispute?')
  await item.getByLabel(/Sent to the disputer in the email, and saved on the report/).fill('The booking record matches this plate.')
  await item.getByRole('button', { name: 'Confirm reject' }).click()
  await expect(item.getByRole('status')).toHaveText('Rejected. The report is public again. Outcome email sent.')
  await expect(item.getByRole('status')).toBeFocused()
  await expect(item.getByRole('button', { name: /dispute/ })).toHaveCount(0)

  await expect.poll(() => publicSummaries(request, P.reject)).toEqual([d.summary])
  const [dispute] = await serviceRows(request, `review_requests?id=eq.${d.id}&select=status,resolved_by,admin_note`)
  expect(dispute).toMatchObject({ status: 'kept', admin_note: 'The booking record matches this plate.' })
  expect(dispute.resolved_by).not.toBeNull()
  const [report] = await serviceRows(request, `reports?id=eq.${d.reportId}&select=status,contested_at,admin_note`)
  expect(report).toMatchObject({ status: 'verified', contested_at: null, admin_note: 'The booking record matches this plate.' })

  await expect.poll(async () => (await mailsTo(request, d.email)).length).toBe(1)
  const [mail] = await mailsTo(request, d.email)
  expect(mail.subject).toBe(`Your AyWait dispute about ${P.reject.slice(0, 3)} ${P.reject.slice(3)}`)
  expect(mail.text).toContain('stays up')
  expect(mail.text).toContain('Reason: The booking record matches this plate.')

  // After a reload the closed dispute is gone from the queue.
  await openDisputes(page)
  await expect(card(page, P.reject)).toHaveCount(0)
})

test('Uphold archives the report for good and emails the disputer that it was removed', async ({ page, request }) => {
  const d = await seed(request, P.uphold, 'unredacted_pii')

  await signIn(page)
  await openDisputes(page)
  const item = card(page, P.uphold)
  await item.getByRole('button', { name: 'Uphold dispute' }).click()
  await expect(item).toContainText('Uphold this dispute?')
  await expect(item.getByLabel(/Saved on the report, where the original reporter may see it\. Not emailed\./)).toBeVisible()
  await item.getByRole('button', { name: 'Confirm uphold' }).click()
  await expect(item.getByRole('status')).toHaveText('Upheld. The report is archived. Outcome email sent.')

  const [report] = await serviceRows(request, `reports?id=eq.${d.reportId}&select=status,contested_at`)
  expect(report).toMatchObject({ status: 'archived', contested_at: null })
  expect(await publicSummaries(request, P.uphold)).toEqual([])
  const [dispute] = await serviceRows(request, `review_requests?id=eq.${d.id}&select=status`)
  expect(dispute.status).toBe('removed')

  await expect.poll(async () => (await mailsTo(request, d.email)).length).toBe(1)
  const [mail] = await mailsTo(request, d.email)
  expect(mail.text).toContain('removed')
  expect(mail.text).not.toContain('stays up')
})

test('double-clicking Reject resolves once; a stale tab gets "Already resolved." and no second email', async ({ page, context, request }) => {
  const d = await seed(request, P.twice, 'cleared_by_platform')

  await signIn(page)
  const stale = await context.newPage()
  await openDisputes(stale)
  await openDisputes(page)

  const item = card(page, P.twice)
  await item.getByRole('button', { name: 'Reject dispute' }).click()
  await item.getByRole('button', { name: 'Confirm reject' }).dblclick()
  await expect(item.getByRole('status')).toHaveText('Rejected. The report is public again. Outcome email sent.')
  await expect.poll(async () => (await mailsTo(request, d.email)).length).toBe(1)

  // The other tab still shows the dispute as open.
  const staleItem = card(stale, P.twice)
  await staleItem.getByRole('button', { name: 'Reject dispute' }).click()
  await staleItem.getByRole('button', { name: 'Confirm reject' }).click()
  await expect(staleItem.getByRole('status')).toHaveText('Already resolved.')

  expect(await mailsTo(request, d.email)).toHaveLength(1)
  const [dispute] = await serviceRows(request, `review_requests?id=eq.${d.id}&select=status`)
  expect(dispute.status).toBe('kept')
  const [report] = await serviceRows(request, `reports?id=eq.${d.reportId}&select=status`)
  expect(report.status).toBe('verified')
})

test('the proof thumbnail renders from a signed URL', async ({ page, request }) => {
  const proofPath = `e2e/${P.proof}-${Date.now()}.png`
  await seed(request, P.proof, 'new_owner', proofPath)

  await signIn(page)
  await openDisputes(page)
  const img = card(page, P.proof).getByRole('img', { name: 'Proof image' })
  await expect(img).toBeVisible()
  await expect(img).toHaveAttribute('src', /\/storage\/v1\/object\/sign\/dispute-proof\//)
  await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
})

test('proof of a dispute decided more than 28 days ago is deleted after any admin page loads', async ({ page, request }) => {
  const proofPath = `e2e/${P.purge}-${Date.now()}.png`
  const d = await seed(request, P.purge, 'new_owner', proofPath)
  await servicePatch(request, `review_requests?id=eq.${d.id}`, {
    status: 'kept',
    resolved_at: new Date(Date.now() - 29 * 86_400_000).toISOString(),
  })
  // A row whose photo is already gone from storage: its path is cleared too, so it isn't retried forever.
  const missing = await seed(request, P.purgeMissing, 'new_owner')
  await servicePatch(request, `review_requests?id=eq.${missing.id}`, {
    proof_path: `e2e/${P.purgeMissing}-${Date.now()}-never-uploaded.png`,
    status: 'removed',
    resolved_at: new Date(Date.now() - 40 * 86_400_000).toISOString(),
  })
  expect(await proofExists(request, proofPath)).toBe(true)

  await signIn(page) // lands on the Queue, not Disputes
  await expect.poll(() => proofExists(request, proofPath)).toBe(false)
  const proofPathOf = async (id: string) => (await serviceRows(request, `review_requests?id=eq.${id}&select=proof_path`))[0].proof_path
  await expect.poll(() => proofPathOf(d.id)).toBeNull()
  await expect.poll(() => proofPathOf(missing.id)).toBeNull()
})

test('booking screenshots are deleted 28 days after a decision, but kept while pending or disputed', async ({ page, request }) => {
  const paths: Record<string, string> = {}
  for (const [plate, status, days] of [
    ['EVD1001', 'verified', 29],
    ['EVD1002', 'verified', 5],
    ['EVD1003', 'contested', 40],
    ['EVD1004', 'pending', 40],
  ] as const) {
    const id = await seedVerifiedReport(request, plate, `Evidence purge ${plate}`)
    paths[plate] = `e2e/${plate}-${Date.now()}.png`
    const up = await request.post(`${SUPABASE_URL}/storage/v1/object/evidence/${paths[plate]}`, {
      headers: { ...serviceHeaders, 'Content-Type': 'image/png' },
      data: PNG,
    })
    expect(up.ok(), await up.text()).toBe(true)
    await servicePatch(request, `reports?id=eq.${id}`, {
      status,
      evidence_path: paths[plate],
      reviewed_at: new Date(Date.now() - days * 86_400_000).toISOString(),
    })
  }
  const pathOf = async (plate: string) => (await serviceRows(request, `reports?plate=eq.${plate}&select=evidence_path`))[0].evidence_path
  const exists = async (p: string) =>
    (await request.get(`${SUPABASE_URL}/storage/v1/object/authenticated/evidence/${p}`, { headers: serviceHeaders })).ok()

  await signIn(page)
  await expect.poll(() => pathOf('EVD1001')).toBeNull()
  expect(await exists(paths.EVD1001)).toBe(false)
  for (const plate of ['EVD1002', 'EVD1003', 'EVD1004']) {
    expect(await pathOf(plate), plate).toBe(paths[plate])
    expect(await exists(paths[plate]), plate).toBe(true)
  }
  await request.delete(`${SUPABASE_URL}/rest/v1/reports?plate=in.(EVD1001,EVD1002,EVD1003,EVD1004)`, { headers: serviceHeaders })
})

test('an older plate-level request is closed without changing any report and without an email', async ({ page, request }) => {
  const [xyz] = await serviceRows(request, 'reports?plate=eq.XYZ5678&select=id,status')
  const email = newEmail('legacy')
  const res = await request.post(`${SUPABASE_URL}/rest/v1/review_requests`, {
    headers: { ...serviceHeaders, Prefer: 'return=representation' },
    data: { plate: LEGACY, report_id: xyz.id, reason: 'false_report', message: 'Linked report is for a different plate.', contact_email: email },
  })
  expect(res.ok(), await res.text()).toBe(true)

  await signIn(page)
  await openDisputes(page)
  const item = card(page, LEGACY)
  await expect(item.getByRole('link', { name: LEGACY, exact: true })).toHaveAttribute('href', `${PUBLIC_SITE}/plate/${LEGACY}`)
  await expect(item).toContainText('Report is for XYZ 5678')
  await expect(item).toContainText('The report is false (older request)')
  await expect(item).toContainText('Supporting details Linked report is for a different plate.')

  await item.getByRole('button', { name: 'Reject dispute' }).click()
  await item.getByRole('button', { name: 'Confirm reject' }).click()
  await expect(item.getByRole('status')).toHaveText('Rejected. Closed without changing the report. No email sent.')

  const [after] = await serviceRows(request, `reports?id=eq.${xyz.id}&select=status`)
  expect(after.status).toBe(xyz.status)
  expect(await mailsTo(request, email)).toHaveLength(0)
})

test('with no open disputes the queue says so', async ({ page, request }) => {
  await servicePatch(request, 'review_requests?status=eq.open', { status: 'kept', resolved_at: new Date().toISOString() })

  await signIn(page)
  await openDisputes(page)
  await expect(page.getByText('No open disputes')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
})
