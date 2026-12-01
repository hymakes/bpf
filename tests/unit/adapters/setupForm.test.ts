import { describe, expect, it } from 'vitest'
import {
  createEmptySetupStatuses,
  readSetupAnswers,
  type SetupSectionStatuses,
} from '@/app/setupForm'
import { DEFAULT_ACCOUNT_TYPE_ID } from '@/domain/accountTypes'
import { createEmptySnapshot } from '@/domain/snapshot'

function formData(values: Record<string, string> = {}): FormData {
  const form = new FormData()
  for (const [key, value] of Object.entries(values)) {
    form.set(key, value)
  }
  return form
}

function statuses(
  overrides: Partial<SetupSectionStatuses> = {},
): SetupSectionStatuses {
  return { ...createEmptySetupStatuses(), ...overrides }
}

describe('readSetupAnswers', () => {
  it('leaves the default current age when the question is skipped', () => {
    const answers = readSetupAnswers({
      formData: formData(),
      statuses: statuses({ currentAge: 'skipped' }),
      currentAgeTouched: true,
      baseSnapshot: createEmptySnapshot(),
      goalIds: [],
      accountIds: [],
    })

    expect(answers.currentAge).toBe(25)
  })

  it('stores null when the current age was explicitly cleared', () => {
    const answers = readSetupAnswers({
      formData: formData(),
      statuses: statuses(),
      currentAgeTouched: true,
      baseSnapshot: createEmptySnapshot(),
      goalIds: [],
      accountIds: [],
    })

    expect(answers.currentAge).toBeNull()
  })

  it('reads answered ages and the Emergency Target from the form', () => {
    const answers = readSetupAnswers({
      formData: formData({
        currentAge: '34',
        retirementAge: '67',
        emergencyTargetMonths: '6',
      }),
      statuses: statuses({
        currentAge: 'answered',
        retirementAge: 'answered',
        review: 'answered',
      }),
      currentAgeTouched: true,
      baseSnapshot: createEmptySnapshot(),
      goalIds: [],
      accountIds: [],
    })

    expect(answers).toMatchObject({
      currentAge: 34,
      retirementAge: 67,
      emergencyTargetMonths: 6,
    })
  })

  it('keeps saved budget values when the budget question is skipped', () => {
    const base = createEmptySnapshot()
    base.budget.housing = 900

    const answers = readSetupAnswers({
      formData: formData({ 'budget.housing': '1200' }),
      statuses: statuses({ budget: 'skipped' }),
      currentAgeTouched: false,
      baseSnapshot: base,
      goalIds: [],
      accountIds: [],
    })

    expect(answers.budget.housing).toBe(900)
  })

  it('fills missing or invalid budget fields from the saved snapshot', () => {
    const base = createEmptySnapshot()
    base.budget.food = 250

    const answers = readSetupAnswers({
      formData: formData({
        'budget.housing': '1200',
        'budget.food': '-10',
      }),
      statuses: statuses({ budget: 'answered' }),
      currentAgeTouched: false,
      baseSnapshot: base,
      goalIds: [],
      accountIds: [],
    })

    expect(answers.budget).toEqual({
      housing: 1200,
      food: 250,
      transportation: 0,
      utilities: 0,
      insurance: 0,
      subscriptions: 0,
    })
  })

  it('reads multiple goals and accounts from the form', () => {
    const answers = readSetupAnswers({
      formData: formData({
        'goal.bike.name': 'New bike',
        'goal.bike.targetAmount': '',
        'goal.bike.currentSaved': '250',
        'goal.bike.targetDate': '2027-06-01',
        'goal.trip.name': 'Trip',
        'goal.trip.targetAmount': '3000',
        'goal.trip.currentSaved': '',
        'goal.trip.targetDate': '',
        'account.checking.name': 'Checking',
        'account.checking.accountTypeId': 'savings',
        'account.checking.balance': '1500',
        'account.retirement.name': '401k',
        'account.retirement.accountTypeId': 'unknown-type',
        'account.retirement.balance': '',
      }),
      statuses: statuses({
        savingsGoals: 'answered',
        accounts: 'answered',
      }),
      currentAgeTouched: false,
      baseSnapshot: createEmptySnapshot(),
      goalIds: ['bike', 'trip'],
      accountIds: ['checking', 'retirement'],
    })

    expect(answers.goals).toEqual([
      {
        id: 'bike',
        name: 'New bike',
        targetAmount: null,
        currentSaved: 250,
        targetDate: '2027-06-01',
      },
      {
        id: 'trip',
        name: 'Trip',
        targetAmount: 3000,
        currentSaved: 0,
        targetDate: null,
      },
    ])
    expect(answers.accounts).toEqual([
      {
        id: 'checking',
        name: 'Checking',
        accountTypeId: 'savings',
        balance: 1500,
      },
      {
        id: 'retirement',
        name: '401k',
        accountTypeId: DEFAULT_ACCOUNT_TYPE_ID,
        balance: 0,
      },
    ])
  })
})
