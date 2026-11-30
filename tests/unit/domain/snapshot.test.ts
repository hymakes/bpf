import { describe, expect, it } from 'vitest'
import { EMERGENCY_FUND_ID, SCHEMA_VERSION } from '@/domain/constants'
import { createEmptySnapshot, validateSnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function issuePaths(snapshot: unknown) {
  const result = validateSnapshot(snapshot)
  return result.ok ? [] : result.issues.map((issue) => issue.path)
}

describe('createEmptySnapshot', () => {
  it('creates a valid v1 snapshot with the neutral defaults', () => {
    const snapshot = createEmptySnapshot()

    expect(snapshot.schemaVersion).toBe(SCHEMA_VERSION)
    expect(snapshot.profile.currentAge).toBe(25)
    expect(snapshot.profile.retirementAge).toBe(65)
    expect(snapshot.profile.inflationRate).toBeCloseTo(0.025)
    expect(snapshot.profile.withdrawalRate).toBeCloseTo(0.04)
    expect(snapshot.profile.emergencyTargetMonths).toBe(3)
    expect(snapshot.profile.lastReviewAt).toBeNull()
    expect(snapshot.budget).toEqual({
      housing: 0,
      food: 0,
      transportation: 0,
      utilities: 0,
      insurance: 0,
      subscriptions: 0,
    })
    expect(snapshot.accounts).toEqual([])
    expect(snapshot.priorityOrder).toEqual([EMERGENCY_FUND_ID])
    expect(snapshot.costs).toEqual({
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: null,
    })
    expect(validateSnapshot(snapshot)).toEqual({ ok: true })
  })

  it('returns a fresh snapshot each time', () => {
    const first = createEmptySnapshot()
    const second = createEmptySnapshot()

    first.accounts.push({
      id: 'account-1',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 0,
      annualRate: 0,
      taxOnWithdrawal: false,
    })

    expect(second.accounts).toEqual([])
  })
})

describe('validateSnapshot', () => {
  it('reports the path of a missing section', () => {
    const snapshot = createEmptySnapshot() as Partial<Snapshot>
    delete snapshot.budget

    expect(issuePaths(snapshot)).toContain('budget')
  })

  it('reports the path of a wrong-typed nested field', () => {
    const snapshot = createEmptySnapshot()
    const broken = {
      ...snapshot,
      accounts: [
        {
          id: 'account-1',
          name: 'Checking',
          accountTypeId: 'cash',
          balance: 'nope',
          annualRate: 0,
          taxOnWithdrawal: false,
        },
      ],
    }

    expect(issuePaths(broken)).toContain('accounts[0].balance')
  })

  it('requires the Emergency Fund in the Priority Order', () => {
    const snapshot = createEmptySnapshot()
    snapshot.priorityOrder = []

    expect(issuePaths(snapshot)).toContain('priorityOrder')
  })

  it('rejects a Transfer that points at a missing Account', () => {
    const snapshot = createEmptySnapshot()
    snapshot.incomes = [{ id: 'income-1', name: 'Salary', monthlyAmount: 1000 }]
    snapshot.transfers = [
      {
        id: 'transfer-1',
        source: { kind: 'income', id: 'income-1' },
        destination: { kind: 'account', id: 'missing' },
        monthlyAmount: 100,
      },
    ]

    expect(issuePaths(snapshot)).toContain('transfers[0].destination.id')
  })

  it('rejects a Priority Order that references an unknown goal', () => {
    const snapshot = createEmptySnapshot()
    snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'missing-goal']

    expect(issuePaths(snapshot)).toContain('priorityOrder[1]')
  })
})
