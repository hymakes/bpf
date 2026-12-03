import { describe, expect, it } from 'vitest'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import { createEmptySnapshot } from '@/domain/snapshot'
import {
  allocateCashReserve,
  cashReserve,
  emergencyTargetAmount,
  monthlyCosts,
  movePriorityItem,
  shortTermRating,
  totalCoverage,
} from '@/domain/shortTerm'
import type { Account, SavingsGoal, Snapshot } from '@/domain/types'

function account(
  id: string,
  accountTypeId: string,
  balance: number,
): Account {
  return {
    id,
    name: id,
    accountTypeId,
    balance,
    annualRate: 0,
    taxOnWithdrawal: false,
  }
}

function goal(
  id: string,
  overrides: Partial<SavingsGoal> = {},
): SavingsGoal {
  return {
    id,
    name: id,
    targetAmount: 1000,
    currentSaved: 0,
    targetDate: null,
    ...overrides,
  }
}

function snapshotWith(mutate: (snapshot: Snapshot) => void): Snapshot {
  const snapshot = createEmptySnapshot()
  mutate(snapshot)
  return snapshot
}

describe('monthlyCosts', () => {
  it('sums the six budget categories', () => {
    const snapshot = snapshotWith((current) => {
      current.budget = {
        housing: 1000,
        food: 200,
        transportation: 100,
        utilities: 50,
        insurance: 75,
        subscriptions: 25,
      }
    })

    expect(monthlyCosts(snapshot.budget)).toBe(1450)
  })
})

describe('cashReserve', () => {
  it('sums cash and savings Accounts and excludes investment Accounts', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [
        account('checking', 'cash', 1000),
        account('savings', 'savings', 2000),
        account('brokerage', 'brokerage', 50000),
        account('401k', '401k', 80000),
      ]
    })

    expect(cashReserve(snapshot)).toBe(3000)
  })

  it('is zero when there are no cash Accounts', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [account('brokerage', 'brokerage', 50000)]
    })

    expect(cashReserve(snapshot)).toBe(0)
  })
})

describe('emergencyTargetAmount', () => {
  it('is Emergency Target months times Monthly Costs', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 3
    })

    expect(emergencyTargetAmount(snapshot)).toBe(3000)
  })

  it('defaults to three months of costs', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
    })

    expect(snapshot.profile.emergencyTargetMonths).toBe(3)
    expect(emergencyTargetAmount(snapshot)).toBe(3000)
  })
})

describe('totalCoverage', () => {
  it('is Cash Reserve divided by Monthly Costs', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.accounts = [account('checking', 'cash', 2500)]
    })

    expect(totalCoverage(snapshot)).toBe(2.5)
  })

  it('returns null when Monthly Costs is zero', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [account('checking', 'cash', 2500)]
    })

    expect(totalCoverage(snapshot)).toBeNull()
  })
})

describe('allocateCashReserve', () => {
  it('funds the Emergency Fund first, then Savings Goals in order, until exhausted', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 3
      current.accounts = [account('checking', 'cash', 5000)]
      current.savingsGoals = [goal('bike', { targetAmount: 1500 }), goal('trip', { targetAmount: 2000 })]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'bike', 'trip']
    })

    const items = allocateCashReserve(snapshot)

    expect(items.map((item) => item.id)).toEqual([
      EMERGENCY_FUND_ID,
      'bike',
      'trip',
    ])
    expect(items[0]).toMatchObject({
      kind: 'emergency',
      targetAmount: 3000,
      allocated: 3000,
      funded: true,
      shortfall: 0,
    })
    expect(items[1]).toMatchObject({
      kind: 'goal',
      targetAmount: 1500,
      allocated: 1500,
      funded: true,
      shortfall: 0,
    })
    expect(items[2]).toMatchObject({
      kind: 'goal',
      targetAmount: 2000,
      allocated: 500,
      funded: false,
      shortfall: 1500,
    })
  })

  it('allocates against the target only, ignoring current saved amounts', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 0
      current.accounts = [account('checking', 'cash', 1000)]
      current.savingsGoals = [
        goal('over', { targetAmount: 800, currentSaved: 5000 }),
        goal('under', { targetAmount: 800, currentSaved: 0 }),
      ]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'over', 'under']
    })

    const items = allocateCashReserve(snapshot)
    const over = items.find((item) => item.id === 'over')
    const under = items.find((item) => item.id === 'under')

    expect(over).toMatchObject({ targetAmount: 800, allocated: 800, funded: true })
    expect(under).toMatchObject({ targetAmount: 800, allocated: 200, funded: false })
  })

  it('excludes a goal with no target from allocation but keeps it as a row', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 0
      current.accounts = [account('checking', 'cash', 1000)]
      current.savingsGoals = [
        goal('noTarget', { targetAmount: null }),
        goal('bike', { targetAmount: 1000 }),
      ]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'noTarget', 'bike']
    })

    const items = allocateCashReserve(snapshot)
    const noTarget = items.find((item) => item.id === 'noTarget')
    const bike = items.find((item) => item.id === 'bike')

    expect(noTarget).toMatchObject({
      targetAmount: null,
      allocated: 0,
      funded: false,
    })
    // The null-target goal consumes none of the reserve.
    expect(bike).toMatchObject({ allocated: 1000, funded: true })
  })

  it('follows the saved Priority Order when the Emergency Fund is moved down', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 3
      current.accounts = [account('checking', 'cash', 3000)]
      current.savingsGoals = [goal('bike', { targetAmount: 3000 })]
      current.priorityOrder = ['bike', EMERGENCY_FUND_ID]
    })

    const items = allocateCashReserve(snapshot)

    expect(items[0]).toMatchObject({ id: 'bike', allocated: 3000, funded: true })
    expect(items[1]).toMatchObject({
      id: EMERGENCY_FUND_ID,
      allocated: 0,
      funded: false,
    })
  })
})

describe('shortTermRating', () => {
  it('reports funded and unfunded goals and the emergency percentage', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 3
      current.accounts = [account('checking', 'cash', 5000)]
      current.savingsGoals = [
        goal('bike', { targetAmount: 1500 }),
        goal('trip', { targetAmount: 2000 }),
        goal('noTarget', { targetAmount: null }),
      ]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'bike', 'trip', 'noTarget']
    })

    const rating = shortTermRating(snapshot)

    expect(rating.cashReserve).toBe(5000)
    expect(rating.emergencyTargetAmount).toBe(3000)
    expect(rating.emergencyPercentFunded).toBe(100)
    expect(rating.totalCoverage).toBe(5)
    expect(rating.fundedGoals.map((item) => item.id)).toEqual(['bike'])
    expect(rating.unfundedGoals.map((item) => item.id)).toEqual(['trip'])
  })

  it('returns a null emergency percentage and coverage when costs are zero', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [account('checking', 'cash', 5000)]
    })

    const rating = shortTermRating(snapshot)

    expect(rating.emergencyPercentFunded).toBeNull()
    expect(rating.totalCoverage).toBeNull()
  })
})

describe('movePriorityItem', () => {
  it('moves an item up and changes the allocation', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.emergencyTargetMonths = 3
      current.accounts = [account('checking', 'cash', 3000)]
      current.savingsGoals = [goal('bike', { targetAmount: 3000 })]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'bike']
    })

    const moved = movePriorityItem(snapshot, 'bike', 'up')

    expect(moved.priorityOrder).toEqual(['bike', EMERGENCY_FUND_ID])
    const items = allocateCashReserve(moved)
    expect(items[0]).toMatchObject({ id: 'bike', allocated: 3000 })
    expect(items[1]).toMatchObject({ id: EMERGENCY_FUND_ID, allocated: 0 })
  })

  it('moves an item down', () => {
    const snapshot = snapshotWith((current) => {
      current.savingsGoals = [goal('a'), goal('b')]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'a', 'b']
    })

    expect(movePriorityItem(snapshot, 'a', 'down').priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'b',
      'a',
    ])
  })

  it('is a no-op at the ends and keeps the Emergency Fund present', () => {
    const snapshot = snapshotWith((current) => {
      current.savingsGoals = [goal('a')]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'a']
    })

    expect(movePriorityItem(snapshot, EMERGENCY_FUND_ID, 'up').priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'a',
    ])
    expect(movePriorityItem(snapshot, 'a', 'down').priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'a',
    ])
  })

  it('does not mutate the original snapshot', () => {
    const snapshot = snapshotWith((current) => {
      current.savingsGoals = [goal('a'), goal('b')]
      current.priorityOrder = [EMERGENCY_FUND_ID, 'a', 'b']
    })

    movePriorityItem(snapshot, 'a', 'down')

    expect(snapshot.priorityOrder).toEqual([EMERGENCY_FUND_ID, 'a', 'b'])
  })
})
