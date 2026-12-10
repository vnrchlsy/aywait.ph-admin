import { describe, expect, it, vi } from 'vitest'
import { proofsToPurge, purgeOldProofs, type ProofStore, type PurgeRow } from './proofPurge'

const DAY = 86_400_000
const now = new Date('2026-12-10T00:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()
const row = (over: Partial<PurgeRow>): PurgeRow => ({
  id: 'd1',
  status: 'kept',
  resolved_at: ago(31),
  proof_path: 'proof/a.png',
  ...over,
})

describe('proofsToPurge', () => {
  it('picks a resolved dispute with proof decided more than 30 days ago', () => {
    expect(proofsToPurge([row({ id: 'kept' }), row({ id: 'removed', status: 'removed' })], now)).toEqual([
      { id: 'kept', proof_path: 'proof/a.png' },
      { id: 'removed', proof_path: 'proof/a.png' },
    ])
  })

  it('keeps proof decided 30 days ago or less', () => {
    expect(proofsToPurge([row({ resolved_at: ago(29) }), row({ resolved_at: ago(30) })], now)).toEqual([])
  })

  it('never touches open disputes, unresolved rows or rows without proof', () => {
    expect(
      proofsToPurge(
        [row({ status: 'open' }), row({ resolved_at: null }), row({ proof_path: null }), row({ proof_path: '' })],
        now,
      ),
    ).toEqual([])
  })
})

function fakeStore(rows: PurgeRow[], over: Partial<ProofStore> = {}) {
  const calls: string[] = []
  const store = {
    listResolvedWithProof: vi.fn(async (before: string) => (calls.push(`list ${before}`), rows)),
    deleteObjects: vi.fn(async (paths: string[]) => void calls.push(`delete ${paths.join()}`)),
    clearProofPaths: vi.fn(async (ids: string[]) => void calls.push(`clear ${ids.join()}`)),
  }
  return { ...store, ...over, calls, spies: store }
}

describe('purgeOldProofs', () => {
  it('asks for rows resolved before the 30-day cutoff, deletes their objects, then clears their paths', async () => {
    const store = fakeStore([row({ id: 'old', proof_path: 'p/old.png' }), row({ id: 'new', resolved_at: ago(2), proof_path: 'p/new.png' })])
    await expect(purgeOldProofs(store, now)).resolves.toBe(1)
    expect(store.calls).toEqual([`list ${ago(30)}`, 'delete p/old.png', 'clear old'])
  })

  it('does nothing when nothing is due', async () => {
    const store = fakeStore([])
    await expect(purgeOldProofs(store, now)).resolves.toBe(0)
    expect(store.calls).toEqual([`list ${ago(30)}`])
  })

  it('keeps the paths when the delete fails, and never throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = fakeStore([row({})], { deleteObjects: vi.fn(async () => Promise.reject(new Error('storage down'))) })
    await expect(purgeOldProofs(store, now)).resolves.toBe(0)
    expect(store.spies.clearProofPaths).not.toHaveBeenCalled()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })

  it('never throws when listing or clearing fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(purgeOldProofs(fakeStore([], { listResolvedWithProof: vi.fn(async () => Promise.reject(new Error('db'))) }), now)).resolves.toBe(0)
    await expect(purgeOldProofs(fakeStore([row({})], { clearProofPaths: vi.fn(async () => Promise.reject(new Error('db'))) }), now)).resolves.toBe(0)
    error.mockRestore()
  })
})
