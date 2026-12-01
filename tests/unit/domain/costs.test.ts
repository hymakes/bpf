import { describe, expect, it } from 'vitest'
import {
  deleteCostsNode,
  eligibleCostsFunders,
  monthlyCosts,
  resolveCostsEdge,
  restoreCostsNode,
  setCostsFundingAccount,
} from '@/domain/costs'
import { deleteAccount } from '@/domain/accountMap'
import { createAccount } from '@/domain/accounts'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function snapshotWithAccounts(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.budget = {
    housing: 1200,
    food: 300,
    transportation: 250,
    utilities: 150,
    insurance: 100,
    subscriptions: 50,
  }
  snapshot.accounts = [
    createAccount({
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
    }),
    createAccount({
      id: 'savings',
      name: 'Savings',
      accountTypeId: 'savings',
      balance: 5000,
    }),
    createAccount({
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
    }),
  ]
  return snapshot
}

describe('monthlyCosts', () => {
  it('sums all six budget categories', () => {
    const snapshot = snapshotWithAccounts()

    expect(monthlyCosts(snapshot.budget)).toBe(2050)
  })
})

describe('eligibleCostsFunders', () => {
  it('offers only cash and savings Accounts', () => {
    const snapshot = snapshotWithAccounts()

    expect(eligibleCostsFunders(snapshot).map((account) => account.id)).toEqual([
      'checking',
      'savings',
    ])
  })
})

describe('resolveCostsEdge', () => {
  it('resolves a funded edge with the current Monthly Costs', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs = {
      included: true,
      fundingAccountId: 'checking',
      previousFundingAccountId: null,
    }

    expect(resolveCostsEdge(snapshot)).toEqual({
      exists: true,
      funder: snapshot.accounts[0],
      amount: 2050,
      reason: 'funded',
    })
  })

  it('tracks budget changes without touching the Costs state', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'checking'

    snapshot.budget.housing = 1500

    expect(resolveCostsEdge(snapshot)).toMatchObject({
      exists: true,
      amount: 2350,
    })
  })

  it('produces no edge and a reason when the Costs node is deleted', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    }

    expect(resolveCostsEdge(snapshot)).toEqual({
      exists: false,
      funder: null,
      amount: 2050,
      reason: 'costs-excluded',
    })
  })

  it('produces no edge and a reason when unfunded', () => {
    const snapshot = snapshotWithAccounts()

    expect(resolveCostsEdge(snapshot)).toEqual({
      exists: false,
      funder: null,
      amount: 2050,
      reason: 'no-funder',
    })
  })

  it('refuses an investment Account as a funder', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'retirement'

    expect(resolveCostsEdge(snapshot)).toMatchObject({
      exists: false,
      funder: null,
      reason: 'funder-not-cash',
    })
  })

  it('reports a funder that no longer exists', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'missing'

    expect(resolveCostsEdge(snapshot)).toMatchObject({
      exists: false,
      funder: null,
      reason: 'funder-missing',
    })
  })
})

describe('Costs lifecycle mutations', () => {
  it('sets exactly one cash or savings funder and can clear it', () => {
    const snapshot = snapshotWithAccounts()

    const funded = setCostsFundingAccount(snapshot, 'savings')
    expect(funded.costs).toEqual({
      included: true,
      fundingAccountId: 'savings',
      previousFundingAccountId: null,
    })

    const cleared = setCostsFundingAccount(funded, null)
    expect(cleared.costs.fundingAccountId).toBeNull()
    expect(resolveCostsEdge(cleared).exists).toBe(false)
    expect(snapshot.costs.fundingAccountId).toBeNull()
  })

  it('rejects Investment Accounts and unknown Accounts', () => {
    const snapshot = snapshotWithAccounts()

    expect(() => setCostsFundingAccount(snapshot, 'retirement')).toThrow(
      /cash or savings/i,
    )
    expect(() => setCostsFundingAccount(snapshot, 'missing')).toThrow(
      /existing Account/i,
    )
  })

  it('deletes the node, remembers the funder, and removes the edge', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'checking'

    const deleted = deleteCostsNode(snapshot)

    expect(deleted.costs).toEqual({
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    })
    expect(resolveCostsEdge(deleted).exists).toBe(false)
  })

  it('restores the node and reuses a previous cash funder', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'checking'
    const deleted = deleteCostsNode(snapshot)

    const restored = restoreCostsNode(deleted)

    expect(restored.costs).toEqual({
      included: true,
      fundingAccountId: 'checking',
      previousFundingAccountId: null,
    })
    expect(resolveCostsEdge(restored).exists).toBe(true)
  })

  it('restores unfunded when the previous funder is gone', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'checking'
    const deleted = deleteCostsNode(snapshot)
    const previousRemoved = deleteAccount(deleted, 'checking')

    const restored = restoreCostsNode(previousRemoved)

    expect(restored.costs).toEqual({
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: null,
    })
    expect(resolveCostsEdge(restored).exists).toBe(false)
  })

  it('restores unfunded when the previous funder is no longer cash', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs.fundingAccountId = 'checking'
    const deleted = deleteCostsNode(snapshot)
    const changed = {
      ...deleted,
      accounts: deleted.accounts.map((account) =>
        account.id === 'checking'
          ? { ...account, accountTypeId: 'brokerage' }
          : account,
      ),
    }

    const restored = restoreCostsNode(changed)

    expect(restored.costs.fundingAccountId).toBeNull()
    expect(resolveCostsEdge(restored).exists).toBe(false)
  })

  it('does not auto-select another cash Account when the funder is deleted', () => {
    const snapshot = snapshotWithAccounts()
    snapshot.costs = {
      included: true,
      fundingAccountId: 'checking',
      previousFundingAccountId: null,
    }

    const next = deleteAccount(snapshot, 'checking')

    expect(next.costs).toEqual({
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: null,
    })
    expect(resolveCostsEdge(next).exists).toBe(false)
  })
})
