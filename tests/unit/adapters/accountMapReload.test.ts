import { beforeEach, describe, expect, it } from 'vitest'
import { toReactFlowElements } from '@/adapters/reactflow/accountMapAdapter'
import { loadSnapshot, saveSnapshot } from '@/data/storage'
import { buildAccountMap } from '@/domain/accountMap'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account } from '@/domain/types'

type AccountWithPosition = Account & {
  position: { x: number; y: number }
}

describe('account map reload', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('recomputes layout from the saved snapshot and ignores persisted positions', () => {
    const snapshot = createEmptySnapshot()
    const checking: AccountWithPosition = {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0,
      taxOnWithdrawal: false,
      position: { x: 999, y: 999 },
    }
    snapshot.accounts = [checking]
    saveSnapshot(snapshot)

    const loaded = loadSnapshot()

    expect(loaded.status).toBe('ok')
    if (loaded.status !== 'ok') {
      return
    }

    const flow = toReactFlowElements(buildAccountMap(loaded.snapshot))

    expect(flow.nodes.map((node) => [node.id, node.position])).toEqual([
      ['account:checking', { x: 320, y: 0 }],
      ['costs', { x: 640, y: 0 }],
    ])
  })
})
