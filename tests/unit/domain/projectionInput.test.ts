import { describe, expect, it } from 'vitest'
import { runProjection } from '@/domain/projection'
import { buildProjectionInput } from '@/domain/projectionInput'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function snapshotWithFundedCosts(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.accounts = [
    {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0.01,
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
  snapshot.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 5000 }]
  snapshot.transfers = [
    {
      id: 'salary-to-checking',
      source: { kind: 'income', id: 'salary' },
      destination: { kind: 'account', id: 'checking' },
      monthlyAmount: 1500,
    },
  ]
  snapshot.budget.housing = 1200
  snapshot.budget.food = 300
  snapshot.costs = {
    included: true,
    fundingAccountId: 'checking',
    previousFundingAccountId: null,
  }
  return snapshot
}

describe('buildProjectionInput', () => {
  it('copies Accounts and Incomes into the normalized input', () => {
    const snapshot = snapshotWithFundedCosts()

    const input = buildProjectionInput(snapshot, 10, new Date(2026, 0, 15))

    expect(input.accounts).toEqual([
      {
        id: 'checking',
        name: 'Checking',
        startingBalance: 2500,
        annualRate: 0.01,
      },
      {
        id: 'retirement',
        name: 'Retirement',
        startingBalance: 40000,
        annualRate: 0.07,
      },
    ])
    expect(input.incomes).toEqual([
      { id: 'salary', name: 'Salary', monthlyAmount: 5000 },
    ])
    expect(input.transfers).toEqual(snapshot.transfers)
    expect(input.horizonYears).toBe(10)
  })

  it('starts in the calendar month after the supplied date', () => {
    const input = buildProjectionInput(
      snapshotWithFundedCosts(),
      10,
      new Date(2025, 11, 20),
    )

    expect(input.startMonth).toEqual({ year: 2026, month: 1 })
  })

  it('passes a funded Costs edge through with its amount and funder', () => {
    const input = buildProjectionInput(
      snapshotWithFundedCosts(),
      10,
      new Date(2026, 0, 1),
    )

    expect(input.costs).toEqual({
      funderAccountId: 'checking',
      monthlyAmount: 1500,
    })
  })

  it('omits Costs when it is unfunded, excluded, or funded by a non-cash Account', () => {
    const unfunded = snapshotWithFundedCosts()
    unfunded.costs.fundingAccountId = null
    expect(buildProjectionInput(unfunded, 10).costs).toBeNull()

    const excluded = snapshotWithFundedCosts()
    excluded.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    }
    expect(buildProjectionInput(excluded, 10).costs).toBeNull()

    const investmentFunder = snapshotWithFundedCosts()
    investmentFunder.costs.fundingAccountId = 'retirement'
    expect(buildProjectionInput(investmentFunder, 10).costs).toBeNull()
  })

  it('leaves the snapshot deep-equal after running a projection', () => {
    const snapshot = snapshotWithFundedCosts()
    const before = structuredClone(snapshot)

    runProjection(buildProjectionInput(snapshot, 10, new Date(2026, 0, 1)))

    expect(snapshot).toEqual(before)
  })
})
