import { describe, expect, it } from 'vitest'
import { buildRetirementChartData } from '@/app/retirementViewModel'
import {
  runRetirementProjection,
  type RetirementPlanInput,
} from '@/domain/retirement'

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
