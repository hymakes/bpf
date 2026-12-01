import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearSnapshot,
  loadSnapshot,
  saveSnapshot,
  SnapshotSaveError,
  STORAGE_KEY,
} from '@/data/storage'
import { createEmptySnapshot } from '@/domain/snapshot'

describe('snapshot storage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('round-trips a snapshot through the bppf key only', () => {
    const snapshot = createEmptySnapshot()

    saveSnapshot(snapshot)

    expect(window.localStorage.length).toBe(1)
    expect(window.localStorage.key(0)).toBe(STORAGE_KEY)
    expect(loadSnapshot()).toEqual({ status: 'ok', snapshot })
  })

  it('preserves the Costs included, funder, and previous funder across reload', () => {
    const snapshot = createEmptySnapshot()
    snapshot.accounts = [
      {
        id: 'checking',
        name: 'Checking',
        accountTypeId: 'cash',
        balance: 1000,
        annualRate: 0,
        taxOnWithdrawal: false,
      },
    ]
    snapshot.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    }

    saveSnapshot(snapshot)

    expect(loadSnapshot()).toEqual({ status: 'ok', snapshot })
  })

  it('reports an empty store explicitly', () => {
    expect(loadSnapshot()).toEqual({ status: 'empty' })
  })

  it('returns a malformed error for invalid JSON and keeps the raw value', () => {
    const raw = '{not json'
    window.localStorage.setItem(STORAGE_KEY, raw)

    const result = loadSnapshot()

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.error.type).toBe('malformed')
    }
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw)
  })

  it('rejects a newer schema version without overwriting it', () => {
    const raw = JSON.stringify({ ...createEmptySnapshot(), schemaVersion: 2 })
    window.localStorage.setItem(STORAGE_KEY, raw)

    const result = loadSnapshot()

    expect(result.status).toBe('error')
    if (result.status === 'error') {
      expect(result.error).toMatchObject({
        type: 'unsupported-version',
        foundVersion: 2,
      })
    }
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw)
  })

  it('returns a malformed error with issue paths for a bad shape', () => {
    const broken = createEmptySnapshot() as unknown as Record<string, unknown>
    delete broken.budget
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(broken))

    const result = loadSnapshot()

    expect(result.status).toBe('error')
    if (result.status === 'error' && result.error.type === 'malformed') {
      expect(result.error.issues?.map((issue) => issue.path)).toContain(
        'budget',
      )
    }
  })

  it('refuses to save an invalid snapshot', () => {
    const broken = createEmptySnapshot()
    broken.transfers = [
      {
        id: 'transfer-1',
        source: { kind: 'income', id: 'missing' },
        destination: { kind: 'account', id: 'missing' },
        monthlyAmount: 10,
      },
    ]

    expect(() => saveSnapshot(broken)).toThrow(SnapshotSaveError)
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('clears the stored snapshot', () => {
    saveSnapshot(createEmptySnapshot())

    clearSnapshot()

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(loadSnapshot()).toEqual({ status: 'empty' })
  })
})
