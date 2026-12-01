import { describe, expect, it } from 'vitest'
import { buildAccountMap } from '@/domain/accountMap'
import { getMonthlyCosts } from '@/domain/budget'
import { markSetupComplete } from '@/domain/setup'
import { createEmptySnapshot } from '@/domain/snapshot'

function populatedSnapshot() {
  const snapshot = createEmptySnapshot()
  snapshot.incomes = [
    { id: 'salary', name: 'Salary', monthlyAmount: 5000 },
  ]
  snapshot.accounts = [
    {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0,
      taxOnWithdrawal: false,
    },
    {
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  snapshot.transfers = [
    {
      id: 'salary-to-checking',
      source: { kind: 'income', id: 'salary' },
      destination: { kind: 'account', id: 'checking' },
      monthlyAmount: 1500,
    },
  ]
  snapshot.budget = {
    housing: 1200,
    food: 300,
    transportation: 0,
    utilities: 0,
    insurance: 0,
    subscriptions: 0,
  }
  snapshot.costs = {
    included: true,
    fundingAccountId: 'checking',
    previousFundingAccountId: null,
  }

  return snapshot
}

describe('getMonthlyCosts', () => {
  it('sums every budget category', () => {
    const snapshot = populatedSnapshot()

    expect(getMonthlyCosts(snapshot.budget)).toBe(1500)
  })
})

describe('buildAccountMap', () => {
  it('maps incomes, accounts, costs, and transfers in insertion order', () => {
    const model = buildAccountMap(populatedSnapshot())

    expect(model.nodes.map((node) => node.id)).toEqual([
      'income:salary',
      'account:checking',
      'account:retirement',
      'costs',
    ])
    expect(model.nodes[1]).toMatchObject({
      kind: 'account',
      name: 'Checking',
      accountTypeLabel: 'Cash',
      category: 'cash',
      balance: 2500,
    })
    expect(model.nodes[3]).toMatchObject({
      kind: 'costs',
      monthlyCosts: 1500,
    })

    expect(model.edges).toEqual([
      {
        id: 'transfer:salary-to-checking',
        source: 'income:salary',
        target: 'account:checking',
        monthlyAmount: 1500,
        derived: false,
        transferId: 'salary-to-checking',
      },
      {
        id: 'costs-edge',
        source: 'account:checking',
        target: 'costs',
        monthlyAmount: 1500,
        derived: true,
        transferId: null,
      },
    ])
  })

  it('omits the Costs node and edge when Costs is deleted', () => {
    const snapshot = populatedSnapshot()
    snapshot.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    }

    const model = buildAccountMap(snapshot)

    expect(model.nodes.map((node) => node.id)).not.toContain('costs')
    expect(model.edges.map((edge) => edge.id)).not.toContain('costs-edge')
  })

  it('keeps the Costs node unfunded when no funding Account is set', () => {
    const snapshot = populatedSnapshot()
    snapshot.costs.fundingAccountId = null

    const model = buildAccountMap(snapshot)

    expect(model.nodes.map((node) => node.id)).toContain('costs')
    expect(model.edges.map((edge) => edge.id)).not.toContain('costs-edge')
  })

  it('keeps the Costs node for an empty snapshot while Costs is included', () => {
    const model = buildAccountMap(createEmptySnapshot())

    expect(model.nodes).toEqual([
      {
        kind: 'costs',
        id: 'costs',
        monthlyCosts: 0,
        funded: false,
        fundingAccountName: null,
      },
    ])
    expect(model.edges).toEqual([])
  })

  it('keeps a Costs-only node when there is spending but no accounts or incomes', () => {
    const snapshot = createEmptySnapshot()
    snapshot.budget.housing = 900

    const model = buildAccountMap(snapshot)

    expect(model.nodes).toEqual([
      {
        kind: 'costs',
        id: 'costs',
        monthlyCosts: 900,
        funded: false,
        fundingAccountName: null,
      },
    ])
  })
})

describe('markSetupComplete', () => {
  it('records the review time on the existing snapshot', () => {
    const snapshot = createEmptySnapshot()
    const completedAt = '2026-11-30T12:00:00.000Z'

    const completed = markSetupComplete(snapshot, completedAt)

    expect(completed.profile.lastReviewAt).toBe(completedAt)
    expect(completed.accounts).toBe(snapshot.accounts)
    expect(snapshot.profile.lastReviewAt).toBeNull()
  })
})
