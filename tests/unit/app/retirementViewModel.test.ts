import { describe, expect, it } from 'vitest'
import {
  ableToRetireLabel,
  buildRetirementChartData,
  buildRetirementSummary,
  readinessLabel,
  retirementSummaryFromSnapshot,
} from '@/app/retirementViewModel'
import {
  runRetirementProjection,
  type RetirementPlanInput,
} from '@/domain/retirement'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, Snapshot } from '@/domain/types'

function plan(overrides: Partial<RetirementPlanInput> = {}): RetirementPlanInput {
  return {
    accounts: [
      {
        id: 'retirement',
        name: 'Retirement',
        startingBalance: 1000,
        annualRate: 0,
        taxOnWithdrawal: false,
      },
    ],
    transfers: [],
    currentAge: 99,
    retirementAge: 100,
    inflationRate: 0.025,
    includeInflation: false,
    includeOngoingTransfers: false,
    withdrawalRate: 0.1,
    effectiveWithdrawalTaxRate: 0,
    retirementIncomeTarget: 0,
    ...overrides,
  }
}

function account(
  id: string,
  overrides: Partial<Account> = {},
): Account {
  return {
    id,
    name: id,
    accountTypeId: 'brokerage',
    balance: 1_000_000,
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

function onTrackSnapshot(): Snapshot {
  return snapshotWith((snapshot) => {
    snapshot.profile.currentAge = 64
    snapshot.profile.retirementAge = 65
    snapshot.profile.retirementIncomeTarget = 10_000
    snapshot.profile.includeInflation = false
    snapshot.profile.withdrawalRate = 0.04
    snapshot.accounts = [account('brokerage')]
  })
}

describe('buildRetirementChartData', () => {
  it('runs from the current age to age 100', () => {
    const projection = runRetirementProjection(plan())
    const data = buildRetirementChartData(projection)

    expect(data.map((point) => point.age)).toEqual([99, 100])
    expect(data[0]).toMatchObject({
      age: 99,
      portfolio: 1000,
      grossWithdrawal: 0,
      netIncome: 0,
    })
    expect(data[1]).toMatchObject({
      age: 100,
      portfolio: 1000,
      grossWithdrawal: 100,
      netIncome: 100,
    })
  })
})

describe('buildRetirementSummary', () => {
  it('marks the able-to-retire age and required portfolio, and rates the plan', () => {
    const projection = runRetirementProjection(
      plan({
        currentAge: 64,
        retirementAge: 65,
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 1_000_000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.04,
        retirementIncomeTarget: 10_000,
      }),
    )

    expect(
      buildRetirementSummary({
        suppressed: false,
        missingInputs: [],
        projection,
        effectiveTarget: 10_000,
        includeInflation: false,
        withdrawalRate: 0.04,
      }),
    ).toEqual({
      kind: 'rated',
      rating: 'on-track',
      readiness: 65,
      ableToRetireAge: 64,
      markerAge: 64,
      markerPortfolio: 250_000,
    })
  })

  it('uses the required portfolio amount at the able-to-retire age for the chart marker', () => {
    const projection = runRetirementProjection(
      plan({
        currentAge: 64,
        retirementAge: 65,
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 1_000_000,
            annualRate: 0.1,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.04,
        retirementIncomeTarget: 50_000,
      }),
    )
    const summary = buildRetirementSummary({
      suppressed: false,
      missingInputs: [],
      projection,
      effectiveTarget: 50_000,
      includeInflation: false,
      withdrawalRate: 0.04,
    })

    expect(summary).toMatchObject({
      kind: 'rated',
      readiness: 68,
      ableToRetireAge: 68,
      markerAge: 68,
      markerPortfolio: 1_250_000,
    })
  })

  it('suppresses the rating when validation fails', () => {
    expect(
      buildRetirementSummary({
        suppressed: true,
        missingInputs: [],
        projection: null,
        effectiveTarget: 10_000,
        includeInflation: false,
        withdrawalRate: 0.04,
      }),
    ).toEqual({ kind: 'suppressed' })
  })

  it('returns Not enough data without a projection', () => {
    const missingInputs = [
      {
        id: 'current-age' as const,
        label: 'Add your current age in Setup',
        href: '/setup?section=current-age',
      },
    ]

    expect(
      buildRetirementSummary({
        suppressed: false,
        missingInputs,
        projection: null,
        effectiveTarget: 10_000,
        includeInflation: false,
        withdrawalRate: 0.04,
      }),
    ).toEqual({ kind: 'not-enough-data', missingInputs })
  })
})

describe('readinessLabel', () => {
  it('names the ready age or the never-ready case', () => {
    expect(readinessLabel(65)).toBe('Ready at age 65')
    expect(readinessLabel(null)).toBe('Not ready by age 100')
  })
})

describe('ableToRetireLabel', () => {
  it('names the able-to-retire age or the never-reached case', () => {
    expect(ableToRetireLabel(60)).toBe('Able to retire at age 60')
    expect(ableToRetireLabel(null)).toBe(
      'Portfolio never reaches the required amount by age 100',
    )
  })
})

describe('retirementSummaryFromSnapshot', () => {
  it('rates an on-track plan and exposes the able-to-retire marker', () => {
    expect(retirementSummaryFromSnapshot(onTrackSnapshot())).toEqual({
      kind: 'rated',
      rating: 'on-track',
      readiness: 65,
      ableToRetireAge: 64,
      markerAge: 64,
      markerPortfolio: 250_000,
    })
  })

  it('rates readiness one year after retirement as Needs attention', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 64
      current.profile.retirementAge = 65
      current.profile.retirementIncomeTarget = 50_000
      current.profile.includeInflation = false
      current.profile.withdrawalRate = 0.04
      current.accounts = [account('brokerage', { annualRate: 0.1 })]
    })

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'rated',
      rating: 'needs-attention',
      readiness: 68,
      ableToRetireAge: 68,
    })
  })

  it('rates a plan that is never ready as At risk', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 64
      current.profile.retirementAge = 65
      current.profile.retirementIncomeTarget = 50_000
      current.profile.includeInflation = false
      current.profile.withdrawalRate = 0.04
      current.accounts = [account('brokerage')]
    })

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'rated',
      rating: 'at-risk',
      readiness: null,
      ableToRetireAge: null,
      markerAge: null,
      markerPortfolio: null,
    })
  })

  it('rates a zero portfolio as At risk', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 64
      current.profile.retirementAge = 65
      current.profile.retirementIncomeTarget = 10_000
      current.profile.includeInflation = false
      current.accounts = [account('brokerage', { balance: 0 })]
    })

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'rated',
      rating: 'at-risk',
    })
  })

  it('uses the inflation-adjusted target when Include inflation is on', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 64
      current.profile.retirementAge = 65
      current.profile.retirementIncomeTarget = 42_000
      current.profile.includeInflation = true
      current.profile.inflationRate = 0.1
      current.profile.withdrawalRate = 0.04
      current.accounts = [account('brokerage', { annualRate: 0.1 })]
    })

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'rated',
      rating: 'at-risk',
      readiness: null,
    })
  })

  it('names a missing effective target instead of producing a rating', () => {
    const snapshot = snapshotWith((current) => {
      current.profile.currentAge = 64
      current.profile.retirementAge = 65
      current.accounts = [account('brokerage')]
    })

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'not-enough-data',
      missingInputs: [
        {
          id: 'retirement-income-target',
          href: '/retirement#retirement-income-target',
        },
      ],
    })
  })

  it('names a missing current age', () => {
    const snapshot = onTrackSnapshot()
    snapshot.profile.currentAge = null

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'not-enough-data',
      missingInputs: [{ id: 'current-age' }],
    })
  })

  it('names missing Investment Accounts', () => {
    const snapshot = onTrackSnapshot()
    snapshot.accounts = []

    expect(retirementSummaryFromSnapshot(snapshot)).toMatchObject({
      kind: 'not-enough-data',
      missingInputs: [{ id: 'accounts' }],
    })
  })

  it('suppresses the rating for out-of-range ages', () => {
    const snapshot = onTrackSnapshot()
    snapshot.profile.currentAge = 17

    expect(retirementSummaryFromSnapshot(snapshot)).toEqual({
      kind: 'suppressed',
    })
  })

  it('suppresses the rating when retirement is not after the current age', () => {
    const snapshot = onTrackSnapshot()
    snapshot.profile.currentAge = 65
    snapshot.profile.retirementAge = 65

    expect(retirementSummaryFromSnapshot(snapshot)).toEqual({
      kind: 'suppressed',
    })
  })
})
