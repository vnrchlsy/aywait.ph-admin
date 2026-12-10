import { describe, expect, it, vi } from 'vitest'
import { PROOF_RETENTION_DAYS, proofsToPurge, purgeOldProofs, supabaseProofStore, type ProofStore, type PurgeRow } from './proofPurge'

const DAY = 86_400_000
const now = new Date('2026-12-10T00:00:00Z')
const ago = (days: number) => new Date(now.getTime() - days * DAY).toISOString()
const row = (over: Partial<PurgeRow>): PurgeRow => ({
  id: 'd1',
  status: 'kept',
  resolved_at: ago(29),
  proof_path: 'proof/a.png',
  ...over,
})

describe('proofsToPurge', () => {
  it('uses a 28-day retention, so photos are gone well within the promised 30 days', () => {
    expect(PROOF_RETENTION_DAYS).toBe(28)
  })

  it('picks a resolved dispute with proof decided more than 28 days ago', () => {
    expect(proofsToPurge([row({ id: 'kept' }), row({ id: 'removed', status: 'removed' })], now)).toEqual([
      { id: 'kept', proof_path: 'proof/a.png' },
      { id: 'removed', proof_path: 'proof/a.png' },
    ])
  })

  it('keeps proof decided 28 days ago or less', () => {
    expect(proofsToPurge([row({ resolved_at: ago(27) }), row({ resolved_at: ago(28) })], now)).toEqual([])
    expect(proofsToPurge([row({ resolved_at: new Date(now.getTime() - 28 * DAY - 1).toISOString() })], now)).toHaveLength(1)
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
    missingObjects: vi.fn(async (paths: string[]) => (calls.push(`missing ${paths.join()}`), [] as string[])),
    clearProofPaths: vi.fn(async (ids: string[]) => void calls.push(`clear ${ids.join()}`)),
  }
  return { ...store, ...over, calls, spies: store }
}

describe('purgeOldProofs', () => {
  it('asks for rows resolved before the 28-day cutoff, deletes their objects, then clears their paths', async () => {
    const store = fakeStore([row({ id: 'old', proof_path: 'p/old.png' }), row({ id: 'new', resolved_at: ago(27), proof_path: 'p/new.png' })])
    await expect(purgeOldProofs(store, now)).resolves.toBe(1)
    expect(store.calls).toEqual([`list ${ago(28)}`, 'delete p/old.png', 'clear old'])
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

  it('clears the paths of objects storage reports as already missing, so they stop being retried', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = fakeStore(
      [row({ id: 'gone', proof_path: 'p/gone.png' }), row({ id: 'stuck', proof_path: 'p/stuck.png' }), row({ id: 'ok', proof_path: 'p/ok.png' })],
      {
        deleteObjects: vi.fn(async () => ['p/ok.png']),
        missingObjects: vi.fn(async (paths: string[]) => paths.filter((p) => p === 'p/gone.png')),
      },
    )
    await expect(purgeOldProofs(store, now)).resolves.toBe(2)
    expect(store.missingObjects).toHaveBeenCalledWith(['p/gone.png', 'p/stuck.png'])
    expect(store.spies.clearProofPaths).toHaveBeenCalledWith(['gone', 'ok'])
    expect(error).toHaveBeenCalledWith('Proof purge: 1 object(s) not deleted')
    error.mockRestore()
  })

  it('keeps the paths it could not delete when the existence check fails', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = fakeStore([row({ id: 'a', proof_path: 'p/a.png' }), row({ id: 'b', proof_path: 'p/b.png' })], {
      deleteObjects: vi.fn(async () => ['p/b.png']),
      missingObjects: vi.fn(async () => Promise.reject(new Error('storage down'))),
    })
    await expect(purgeOldProofs(store, now)).resolves.toBe(1)
    expect(store.spies.clearProofPaths).toHaveBeenCalledWith(['b'])
    error.mockRestore()
  })

  it('does nothing when nothing is due', async () => {
    const store = fakeStore([])
    await expect(purgeOldProofs(store, now)).resolves.toBe(0)
    expect(store.calls).toEqual([`list ${ago(28)}`])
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
      order: (...a: unknown[]) => (calls.push(['order', ...a]), query),
      limit: async (...a: unknown[]) => (calls.push(['limit', ...a]), { data: [row({})], error: null }),
      update: (...a: unknown[]) => (calls.push(['update', ...a]), query),
      in: async (...a: unknown[]) => (calls.push(['in', ...a]), { error: null }),
    }
    const client = {
      from: (t: string) => (calls.push(['from', t]), query),
      storage: {
        from: (b: string) => ({
          remove: async (paths: string[]) => (calls.push(['remove', b, paths]), { data: [{ name: paths[0] }], error: null }),
          exists: async (p: string) => {
            calls.push(['exists', b, p])
            if (p.includes('boom')) throw new Error('network')
            return p.includes('gone') ? { data: false, error: { message: 'Object not found' } } : { data: true, error: null }
          },
        }),
      },
    }
    return { client: client as unknown as Parameters<typeof supabaseProofStore>[0], calls }
  }

  it('lists decided disputes with proof resolved before the cutoff, oldest decision first', async () => {
    const { client, calls } = fakeClient()
    await expect(supabaseProofStore(client).listResolvedWithProof('2026-11-10T00:00:00.000Z')).resolves.toEqual([row({})])
    expect(calls).toEqual([
      ['from', 'review_requests'],
      ['select', 'id, status, resolved_at, proof_path'],
      ['neq', 'status', 'open'],
      ['not', 'proof_path', 'is', null],
      ['lt', 'resolved_at', '2026-11-10T00:00:00.000Z'],
      ['order', 'resolved_at', { ascending: true }],
      ['order', 'id', { ascending: true }],
      ['limit', 100],
    ])
  })

  it('deletes from the dispute-proof bucket and returns what storage deleted', async () => {
    const { client, calls } = fakeClient()
    await expect(supabaseProofStore(client).deleteObjects(['p/a.png', 'p/b.png'])).resolves.toEqual(['p/a.png'])
    expect(calls).toEqual([['remove', 'dispute-proof', ['p/a.png', 'p/b.png']]])
  })

  it('reports as missing only the paths storage says do not exist (errors count as present)', async () => {
    const { client, calls } = fakeClient()
    await expect(supabaseProofStore(client).missingObjects(['p/gone.png', 'p/here.png', 'p/boom.png'])).resolves.toEqual(['p/gone.png'])
    expect(calls).toEqual([
      ['exists', 'dispute-proof', 'p/gone.png'],
      ['exists', 'dispute-proof', 'p/here.png'],
      ['exists', 'dispute-proof', 'p/boom.png'],
    ])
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
