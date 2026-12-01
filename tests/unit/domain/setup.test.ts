import { describe, expect, it } from 'vitest'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import {
  applyDefaultAges,
  applySetupAnswers,
  getAgeError,
  type SetupAnswers,
} from '@/domain/setup'
import { createEmptySnapshot, validateSnapshot } from '@/domain/snapshot'

function answers(overrides: Partial<SetupAnswers> = {}): SetupAnswers {
  return {
    currentAge: 34,
    retirementAge: 67,
    emergencyTargetMonths: 6,
    budget: {
      housing: 1200,
      food: 400,
      transportation: 150,
      utilities: 200,
      insurance: 100,
      subscriptions: 50,
    },
    goals: [],
    accounts: [],
    ...overrides,
  }
}

describe('getAgeError', () => {
  it('accepts ages from 18 to 99 and blank values', () => {
    for (const value of ['18', '25', '99', '']) {
      expect(getAgeError(value)).toBeNull()
    }
  })

  it('rejects ages outside 18 to 99', () => {
    expect(getAgeError('17')).toMatch(/between 18 and 99/i)
    expect(getAgeError('100')).toMatch(/between 18 and 99/i)
    expect(getAgeError('-1')).toMatch(/between 18 and 99/i)
  })

  it('rejects fractional ages', () => {
    expect(getAgeError('25.5')).toMatch(/whole number/i)
  })
})

describe('applyDefaultAges', () => {
  it('resets both ages without changing the rest of the plan', () => {
    const base = createEmptySnapshot()
    base.profile.currentAge = 32
    base.profile.retirementAge = 70
    base.budget.housing = 1200

    const snapshot = applyDefaultAges(base)

    expect(snapshot.profile).toMatchObject({
      currentAge: 25,
      retirementAge: 65,
    })
    expect(snapshot.budget.housing).toBe(1200)
  })
})

describe('applySetupAnswers', () => {
  it('applies profile, budget, goal, and account answers', () => {
    const snapshot = applySetupAnswers(
      createEmptySnapshot(),
      answers({
        goals: [
          {
            id: 'bike',
            name: 'New bike',
            targetAmount: null,
            currentSaved: 100,
            targetDate: null,
          },
        ],
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            accountTypeId: 'cash',
            balance: 500,
          },
        ],
      }),
    )

    expect(snapshot.profile).toMatchObject({
      currentAge: 34,
      retirementAge: 67,
      emergencyTargetMonths: 6,
      lastReviewAt: null,
    })
    expect(snapshot.budget.housing).toBe(1200)
    expect(snapshot.savingsGoals).toHaveLength(1)
    expect(snapshot.accounts[0]).toMatchObject({
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 500,
      annualRate: 0,
      taxOnWithdrawal: false,
    })
    expect(snapshot.priorityOrder).toEqual([EMERGENCY_FUND_ID, 'bike'])
    expect(validateSnapshot(snapshot)).toEqual({ ok: true })
  })

  it('preserves account rates and keeps a removed goal out of the Priority Order', () => {
    const base = createEmptySnapshot()
    base.accounts = [
      {
        id: 'brokerage',
        name: 'Old brokerage',
        accountTypeId: 'brokerage',
        balance: 1000,
        annualRate: 0.07,
        taxOnWithdrawal: true,
      },
    ]
    base.savingsGoals = [
      {
        id: 'bike',
        name: 'New bike',
        targetAmount: 1000,
        currentSaved: 100,
        targetDate: null,
      },
      {
        id: 'car',
        name: 'Car',
        targetAmount: 5000,
        currentSaved: 1000,
        targetDate: null,
      },
    ]
    base.priorityOrder = [EMERGENCY_FUND_ID, 'car', 'bike']

    const snapshot = applySetupAnswers(
      base,
      answers({
        goals: [
          {
            id: 'bike',
            name: 'New bike',
            targetAmount: 1200,
            currentSaved: 300,
            targetDate: '2027-06-01',
          },
          {
            id: 'trip',
            name: 'Trip',
            targetAmount: 3000,
            currentSaved: 0,
            targetDate: null,
          },
        ],
        accounts: [
          {
            id: 'brokerage',
            name: 'Brokerage',
            accountTypeId: 'brokerage',
            balance: 1500,
          },
        ],
      }),
    )

    expect(snapshot.accounts[0]).toMatchObject({
      name: 'Brokerage',
      balance: 1500,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    })
    expect(snapshot.priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'bike',
      'trip',
    ])
    expect(validateSnapshot(snapshot)).toEqual({ ok: true })
  })
})
