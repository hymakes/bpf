import { describe, expect, it } from 'vitest'
import {
  ableToRetireAge,
  longTermRating,
  missingRetirementInputs,
  retirementReadiness,
  retirementReadinessInputs,
  type PortfolioThresholdYear,
  type ReadinessYear,
  type RetirementMissingInput,
} from '@/domain/retirement'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, Snapshot } from '@/domain/types'

function year(
  age: number,
  netIncome: number,
  targetAtAge: number,
): ReadinessYear {
  return { age, netIncome, targetAtAge }
}

function account(
  id: string,
  overrides: Partial<Account> = {},
): Account {
  return {
    id,
    name: id,
    accountTypeId: 'brokerage',
    balance: 1000,
    annualRate: 0,
    taxOnWithdrawal: false,
    ...overrides,
  }
}

function snapshotWith(mutate: (snapshot: Snapshot) => void): Snapshot {
  const snapshot = createEmptySnapshot()
  mutate(snapshot)
  return snapshot
}

describe('retirementReadiness', () => {
  it('returns the retirement age when net income exactly meets the target', () => {
    expect(
      retirementReadiness([year(65, 10_000, 10_000)], 10_000, false, 64),
    ).toBe(65)
  })

  it('returns the first age at or after retirement when income meets the target', () => {
    const series = [
      year(65, 8_000, 10_000),
      year(66, 9_500, 10_000),
      year(67, 10_500, 10_000),
      year(68, 12_000, 10_000),
    ]

    expect(retirementReadiness(series, 10_000, false, 64)).toBe(67)
  })

  it('returns null when the plan is never ready by age 100', () => {
    const series = [
      year(65, 1_000, 10_000),
      year(100, 9_999, 10_000),
    ]

    expect(retirementReadiness(series, 10_000, false, 64)).toBeNull()
  })

  it('uses the inflation-adjusted target at each age when Include inflation is on', () => {
    const series = [
      year(65, 11_000, 12_000),
      year(66, 11_000, 11_000),
    ]

    expect(retirementReadiness(series, 10_000, true, 64)).toBe(66)
  })

  it("keeps today's dollars when Include inflation is off", () => {
    const series = [
      year(65, 11_000, 12_000),
      year(66, 11_000, 13_000),
    ]

    expect(retirementReadiness(series, 10_000, false, 64)).toBe(65)
  })

  it('ignores ages before the current age and accumulation years with no income', () => {
    const series = [year(63, 0, 10_000), year(64, 0, 10_000), year(65, 10_000, 10_000)]

    expect(retirementReadiness(series, 10_000, false, 64)).toBe(65)
  })

  it('returns null when the effective target is missing', () => {
    expect(retirementReadiness([year(65, 10_000, 10_000)], 0, false, 64)).toBeNull()
  })
})

function thresholdYear(
  age: number,
  startingPortfolio: number,
  targetAtAge: number,
): PortfolioThresholdYear {
  return { age, startingPortfolio, targetAtAge }
}

describe('ableToRetireAge', () => {
  it('returns an accumulation age before retirement when the portfolio already funds the target', () => {
    const series = [
      thresholdYear(58, 200_000, 10_000),
      thresholdYear(59, 260_000, 10_000),
      thresholdYear(60, 300_000, 10_000),
    ]

    expect(ableToRetireAge(series, 10_000, false, 0.04, 58)).toBe(59)
  })

  it('returns the current age when the portfolio is already large enough', () => {
    const series = [thresholdYear(64, 1_000_000, 10_000)]

    expect(ableToRetireAge(series, 10_000, false, 0.04, 64)).toBe(64)
  })

  it('returns null when the portfolio never reaches the required amount', () => {
    const series = [
      thresholdYear(64, 100_000, 10_000),
      thresholdYear(100, 240_000, 10_000),
    ]

    expect(ableToRetireAge(series, 10_000, false, 0.04, 64)).toBeNull()
  })

  it('uses the inflation-adjusted target when Include inflation is on', () => {
    const series = [
      thresholdYear(64, 900_000, 40_000),
      thresholdYear(65, 1_050_000, 44_000),
    ]

    // Off: required stays 1,000,000, reached at 65.
    expect(ableToRetireAge(series, 40_000, false, 0.04, 64)).toBe(65)
    // On: required at 65 is 44,000 / 0.04 = 1,100,000, not reached.
    expect(ableToRetireAge(series, 40_000, true, 0.04, 64)).toBeNull()
  })

  it('returns null when the withdrawal rate or target is missing', () => {
    const series = [thresholdYear(64, 1_000_000, 10_000)]

    expect(ableToRetireAge(series, 10_000, false, 0, 64)).toBeNull()
    expect(ableToRetireAge(series, 0, false, 0.04, 64)).toBeNull()
  })
})

describe('longTermRating', () => {
  it('is On track when readiness is at the retirement age exactly', () => {
    expect(longTermRating(65, 65, 100_000, [])).toEqual({
      kind: 'rated',
      rating: 'on-track',
      readiness: 65,
    })
  })

  it('is Needs attention when readiness is one year after retirement', () => {
    expect(longTermRating(66, 65, 100_000, [])).toEqual({
      kind: 'rated',
      rating: 'needs-attention',
      readiness: 66,
    })
  })

  it('is Needs attention when readiness is exactly age 100', () => {
    expect(longTermRating(100, 65, 100_000, [])).toEqual({
      kind: 'rated',
      rating: 'needs-attention',
      readiness: 100,
    })
  })

  it('is At risk when the plan is never ready', () => {
    expect(longTermRating(null, 65, 100_000, [])).toEqual({
      kind: 'rated',
      rating: 'at-risk',
      readiness: null,
    })
  })

  it('is At risk when the portfolio is zero even if readiness is at the current age', () => {
    expect(longTermRating(65, 65, 0, [])).toEqual({
      kind: 'rated',
      rating: 'at-risk',
      readiness: 65,
    })
  })

  it('is At risk when the portfolio is negative', () => {
    expect(longTermRating(65, 65, -1, [])).toEqual({
      kind: 'rated',
      rating: 'at-risk',
      readiness: 65,
    })
  })

  it('is Not enough data and returns the missing inputs before any other rule', () => {
    const missingInputs: RetirementMissingInput[] = [
      {
        id: 'current-age',
        label: 'Add your current age in Setup',
        href: '/setup?section=current-age',
      },
    ]

    expect(longTermRating(null, 65, 0, missingInputs)).toEqual({
      kind: 'not-enough-data',
      missingInputs,
    })
  })
})

describe('missingRetirementInputs', () => {
  it('names every missing input with its deep link', () => {
    expect(
      missingRetirementInputs({
        currentAge: null,
        retirementAge: null,
        effectiveTarget: 0,
        investmentAccountCount: 0,
      }),
    ).toEqual([
      {
        id: 'current-age',
        label: 'Add your current age in Setup',
        href: '/setup?section=current-age',
      },
      {
        id: 'retirement-age',
        label: 'Add your retirement age in Setup',
        href: '/setup?section=retirement-age',
      },
      {
        id: 'retirement-income-target',
        label: 'Set your Retirement Income Target',
        href: '/retirement#retirement-income-target',
      },
      {
        id: 'accounts',
        label: 'Add Investment Accounts in Setup',
        href: '/setup?section=accounts',
      },
    ])
  })

  it('returns no missing inputs when every readiness input is present', () => {
    expect(
      missingRetirementInputs({
        currentAge: 40,
        retirementAge: 65,
        effectiveTarget: 40_000,
        investmentAccountCount: 1,
      }),
    ).toEqual([])
  })

  it('does not treat a zero balance as a missing Investment Account', () => {
    expect(
      missingRetirementInputs({
        currentAge: 40,
        retirementAge: 65,
        effectiveTarget: 40_000,
        investmentAccountCount: 1,
      }),
    ).toEqual([])
  })
})

describe('retirementReadinessInputs', () => {
  it('reads the effective target and Investment Account count from the snapshot', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 40
      current.profile.retirementAge = 65
      current.profile.retirementIncomeTarget = 42_000
      current.accounts = [
        account('brokerage'),
        account('401k', { accountTypeId: '401k' }),
        account('checking', { accountTypeId: 'cash' }),
      ]
    })

    expect(retirementReadinessInputs(snapshot)).toEqual({
      currentAge: 40,
      retirementAge: 65,
      effectiveTarget: 42_000,
      investmentAccountCount: 2,
    })
  })

  it('falls back to Monthly Costs × 12 for the effective target', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1_000
      current.budget.food = 500
    })

    expect(retirementReadinessInputs(snapshot)).toMatchObject({
      currentAge: 25,
      retirementAge: 65,
      effectiveTarget: 18_000,
      investmentAccountCount: 0,
    })
  })
})
