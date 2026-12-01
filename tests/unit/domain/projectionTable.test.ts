import { describe, expect, it } from 'vitest'
import { runProjection, type ProjectionInput } from '@/domain/projection'
import { groupProjectionByYear } from '@/domain/projectionTable'

function sampleInput(
  overrides: Partial<ProjectionInput> = {},
): ProjectionInput {
  return {
    accounts: [
      {
        id: 'checking',
        name: 'Checking',
        startingBalance: 2000,
        annualRate: 0,
      },
      {
        id: 'retirement',
        name: 'Retirement',
        startingBalance: 10000,
        annualRate: 0.12,
      },
    ],
    incomes: [{ id: 'paycheck', name: 'Paycheck', monthlyAmount: 3000 }],
    transfers: [
      {
        id: 'paycheck-to-checking',
        source: { kind: 'income', id: 'paycheck' },
        destination: { kind: 'account', id: 'checking' },
        monthlyAmount: 2000,
      },
      {
        id: 'checking-to-retirement',
        source: { kind: 'account', id: 'checking' },
        destination: { kind: 'account', id: 'retirement' },
        monthlyAmount: 500,
      },
    ],
    costs: { funderAccountId: 'checking', monthlyAmount: 1800 },
    horizonYears: 2,
    startMonth: { year: 2026, month: 10 },
    ...overrides,
  }
}

describe('groupProjectionByYear', () => {
  it('groups months by calendar year, including partial first and final years', () => {
    const result = runProjection(sampleInput())
    const years = groupProjectionByYear(result, 2026)

    expect(
      years.map((group) => ({
        year: group.year,
        isCurrentYear: group.isCurrentYear,
        months: group.months.map((month) => month.month),
      })),
    ).toEqual([
      { year: 2026, isCurrentYear: true, months: [10, 11, 12] },
      {
        year: 2027,
        isCurrentYear: false,
        months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      },
      {
        year: 2028,
        isCurrentYear: false,
        months: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      },
    ])
  })

  it('keeps each aggregate row equal to the sum of its per-Account rows', () => {
    const result = runProjection(sampleInput())
    const years = groupProjectionByYear(result, 2026)

    for (const year of years) {
      for (const month of year.months) {
        const sum = (
          key:
            | 'startingBalance'
            | 'returnAmount'
            | 'transfersIn'
            | 'transfersOut'
            | 'endingBalance',
        ) =>
          month.accountRows.reduce((total, row) => total + row[key], 0)

        expect(month.aggregate.startingBalance).toBe(sum('startingBalance'))
        expect(month.aggregate.returnAmount).toBe(sum('returnAmount'))
        expect(month.aggregate.transfersIn).toBe(sum('transfersIn'))
        expect(month.aggregate.transfersOut).toBe(sum('transfersOut'))
        expect(month.aggregate.endingBalance).toBe(sum('endingBalance'))
      }
    }
  })

  it('builds a shared row shape for aggregate and per-Account rows', () => {
    const result = runProjection(
      sampleInput({
        horizonYears: 1,
        startMonth: { year: 2026, month: 1 },
      }),
    )
    const firstMonth = groupProjectionByYear(result, 2026)[0].months[0]

    expect(firstMonth.aggregate).toEqual({
      id: 'month:1',
      label: 'Jan 2026',
      startingBalance: 12000,
      returnAmount: 95,
      transfersIn: 2500,
      transfersOut: 2300,
      endingBalance: 12295,
    })
    expect(firstMonth.accountRows).toEqual([
      {
        id: 'month:1:account:checking',
        accountId: 'checking',
        label: 'Checking',
        startingBalance: 2000,
        returnAmount: 0,
        transfersIn: 2000,
        transfersOut: 2300,
        endingBalance: 1700,
      },
      {
        id: 'month:1:account:retirement',
        accountId: 'retirement',
        label: 'Retirement',
        startingBalance: 10000,
        returnAmount: 95,
        transfersIn: 500,
        transfersOut: 0,
        endingBalance: 10595,
      },
    ])
  })
})
