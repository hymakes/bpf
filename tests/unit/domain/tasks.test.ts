import { describe, expect, it } from 'vitest'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import { createEmptySnapshot } from '@/domain/snapshot'
import { deriveTasks } from '@/domain/tasks'
import type { Account, Snapshot } from '@/domain/types'

const NOW = new Date('2026-01-31T12:00:00.000Z')

function account(id: string, accountTypeId: string): Account {
  return {
    id,
    name: id,
    accountTypeId,
    balance: 1000,
    annualRate: 0,
    taxOnWithdrawal: false,
  }
}

function completeSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.budget.housing = 1200
  snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
  snapshot.accounts = [
    account('checking', 'cash'),
    account('brokerage', 'brokerage'),
  ]
  snapshot.costs.fundingAccountId = 'checking'
  return snapshot
}

function taskIds(snapshot: Snapshot): string[] {
  return deriveTasks(snapshot, NOW).map((task) => task.id)
}

describe('deriveTasks', () => {
  it('has no tasks for a complete, recently reviewed plan', () => {
    expect(deriveTasks(completeSnapshot(), NOW)).toEqual([])
  })

  it('adds the current-age task only when the age is null', () => {
    const snapshot = completeSnapshot()
    snapshot.profile.currentAge = null

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'add-current-age',
      label: 'Add current age',
      href: '/setup?section=current-age',
    })

    snapshot.profile.currentAge = 25
    expect(taskIds(snapshot)).not.toContain('add-current-age')
  })

  it('adds the monthly-costs task when every category is zero', () => {
    const snapshot = completeSnapshot()
    snapshot.budget = {
      housing: 0,
      food: 0,
      transportation: 0,
      utilities: 0,
      insurance: 0,
      subscriptions: 0,
    }

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'add-monthly-costs',
      label: 'Add monthly costs',
      href: '/setup?section=budget',
    })
  })

  it('adds the investment-account task when no investment account exists', () => {
    const snapshot = completeSnapshot()
    snapshot.accounts = [account('checking', 'cash')]

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'add-investment-account',
      label: 'Add an investment account',
      href: '/setup?section=accounts',
    })
  })

  it('adds the cash-account task only when Monthly Costs and no cash account exist', () => {
    const snapshot = completeSnapshot()
    snapshot.accounts = [account('brokerage', 'brokerage')]

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'add-cash-account',
      label: 'Add a cash or savings account',
      href: '/setup?section=accounts',
    })

    snapshot.budget.housing = 0
    expect(taskIds(snapshot)).not.toContain('add-cash-account')
  })

  it('treats a savings account as a cash account', () => {
    const snapshot = completeSnapshot()
    snapshot.accounts = [
      account('savings', 'savings'),
      account('brokerage', 'brokerage'),
    ]

    expect(taskIds(snapshot)).not.toContain('add-cash-account')
  })

  it('asks to choose a Costs Funding Account when funded Cash exists but Costs is unfunded', () => {
    const snapshot = completeSnapshot()
    snapshot.costs.fundingAccountId = null

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'choose-costs-funding-account',
      label: 'Choose a Costs Funding Account',
      href: '/map',
    })

    snapshot.costs.fundingAccountId = 'checking'
    expect(taskIds(snapshot)).not.toContain('choose-costs-funding-account')
  })

  it('does not ask to choose a funder when Monthly Costs are zero', () => {
    const snapshot = completeSnapshot()
    snapshot.costs.fundingAccountId = null
    snapshot.budget.housing = 0

    expect(taskIds(snapshot)).not.toContain('choose-costs-funding-account')
  })

  it('asks to restore a deleted Costs node until it is restored', () => {
    const snapshot = completeSnapshot()
    snapshot.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'checking',
    }

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'restore-costs-node',
      label: 'Restore the Costs node',
      href: '/map',
    })

    snapshot.costs = {
      included: true,
      fundingAccountId: 'checking',
      previousFundingAccountId: null,
    }
    expect(taskIds(snapshot)).not.toContain('restore-costs-node')
  })

  it('does not treat an unknown account type as a cash account', () => {
    const snapshot = completeSnapshot()
    snapshot.accounts = [account('legacy', 'unknown-type')]

    expect(taskIds(snapshot)).toEqual(
      expect.arrayContaining(['add-investment-account', 'add-cash-account']),
    )
  })

  it('adds one task for each Savings Goal missing a target', () => {
    const snapshot = completeSnapshot()
    snapshot.savingsGoals = [
      {
        id: 'bike',
        name: 'New bike',
        targetAmount: null,
        currentSaved: 100,
        targetDate: null,
      },
      {
        id: 'house',
        name: 'House deposit',
        targetAmount: 20000,
        currentSaved: 5000,
        targetDate: null,
      },
    ]
    snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'bike', 'house']

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'complete-goal-bike',
      label: 'Complete the target for New bike',
      href: '/setup?section=savings-goals',
    })
    expect(taskIds(snapshot)).not.toContain('complete-goal-house')
  })

  it('adds the review task when 30 days have elapsed', () => {
    const snapshot = completeSnapshot()
    snapshot.profile.lastReviewAt = '2026-01-01T11:59:59.999Z'

    expect(deriveTasks(snapshot, NOW)).toContainEqual({
      id: 'review-plan',
      label: 'Review your plan',
      href: '/setup?section=review',
    })
  })

  it('does not add the review task before 30 days have elapsed', () => {
    const snapshot = completeSnapshot()
    snapshot.profile.lastReviewAt = '2026-01-01T12:00:00.001Z'

    expect(taskIds(snapshot)).not.toContain('review-plan')
  })

  it('treats a missing review date as due', () => {
    const snapshot = completeSnapshot()
    snapshot.profile.lastReviewAt = null

    expect(taskIds(snapshot)).toContain('review-plan')
  })
})
