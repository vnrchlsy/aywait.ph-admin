import { describe, expect, it, vi } from 'vitest'
import { proofsToPurge, purgeOldProofs, supabaseProofStore, type ProofStore, type PurgeRow } from './proofPurge'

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
    deleteObjects: vi.fn(async (paths: string[]) => (calls.push(`delete ${paths.join()}`), paths)),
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

  it('clears only the paths whose objects were confirmed deleted', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = fakeStore([row({ id: 'a', proof_path: 'p/a.png' }), row({ id: 'b', proof_path: 'p/b.png' })], {
      deleteObjects: vi.fn(async () => ['p/b.png']),
    })
    await expect(purgeOldProofs(store, now)).resolves.toBe(1)
    expect(store.spies.clearProofPaths).toHaveBeenCalledWith(['b'])
    expect(error).toHaveBeenCalledWith('Proof purge: 1 object(s) not deleted')

    const refused = fakeStore([row({})], { deleteObjects: vi.fn(async () => []) })
    await expect(purgeOldProofs(refused, now)).resolves.toBe(0)
    expect(refused.spies.clearProofPaths).not.toHaveBeenCalled()
    error.mockRestore()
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

describe('supabaseProofStore', () => {
  function fakeClient() {
    const calls: unknown[][] = []
    const query = {
      select: (...a: unknown[]) => (calls.push(['select', ...a]), query),
      neq: (...a: unknown[]) => (calls.push(['neq', ...a]), query),
      not: (...a: unknown[]) => (calls.push(['not', ...a]), query),
      lt: (...a: unknown[]) => (calls.push(['lt', ...a]), query),
      limit: async (...a: unknown[]) => (calls.push(['limit', ...a]), { data: [row({})], error: null }),
      update: (...a: unknown[]) => (calls.push(['update', ...a]), query),
      in: async (...a: unknown[]) => (calls.push(['in', ...a]), { error: null }),
    }
    const client = {
      from: (t: string) => (calls.push(['from', t]), query),
      storage: {
        from: (b: string) => ({
          remove: async (paths: string[]) => (calls.push(['remove', b, paths]), { data: [{ name: paths[0] }], error: null }),
        }),
      },
    }
    return { client: client as unknown as Parameters<typeof supabaseProofStore>[0], calls }
  }

  it('lists decided disputes with proof resolved before the cutoff', async () => {
    const { client, calls } = fakeClient()
    await expect(supabaseProofStore(client).listResolvedWithProof('2026-11-10T00:00:00.000Z')).resolves.toEqual([row({})])
    expect(calls).toEqual([
      ['from', 'review_requests'],
      ['select', 'id, status, resolved_at, proof_path'],
      ['neq', 'status', 'open'],
      ['not', 'proof_path', 'is', null],
      ['lt', 'resolved_at', '2026-11-10T00:00:00.000Z'],
      ['limit', 100],
    ])
  })

  it('deletes from the dispute-proof bucket and returns what storage deleted', async () => {
    const { client, calls } = fakeClient()
    await expect(supabaseProofStore(client).deleteObjects(['p/a.png', 'p/b.png'])).resolves.toEqual(['p/a.png'])
    expect(calls).toEqual([['remove', 'dispute-proof', ['p/a.png', 'p/b.png']]])
  })

  it('clears proof_path on the given disputes', async () => {
    const { client, calls } = fakeClient()
    await supabaseProofStore(client).clearProofPaths(['d1', 'd2'])
    expect(calls).toEqual([
      ['from', 'review_requests'],
      ['update', { proof_path: null }],
      ['in', 'id', ['d1', 'd2']],
    ])
  })
})
