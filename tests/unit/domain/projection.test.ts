import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PROJECTION_HORIZON_YEARS,
  MAX_PROJECTION_HORIZON_YEARS,
  MIN_PROJECTION_HORIZON_YEARS,
  effectiveMonthlyRate,
  isValidProjectionHorizon,
  nextCalendarMonth,
  parseProjectionHorizonYears,
  runProjection,
  type ProjectionInput,
} from '@/domain/projection'

function projectionInput(
  overrides: Partial<ProjectionInput> = {},
): ProjectionInput {
  return {
    accounts: [],
    incomes: [],
    transfers: [],
    costs: null,
    horizonYears: 1,
    startMonth: { year: 2026, month: 1 },
    ...overrides,
  }
}

describe('effectiveMonthlyRate', () => {
  it('keeps a zero annual rate at zero', () => {
    expect(effectiveMonthlyRate(0)).toBe(0)
  })

  it('converts annual rates with (1 + r)^(1/12) - 1', () => {
    expect(effectiveMonthlyRate(0.07)).toBeCloseTo(0.005654145387405274, 12)
    expect(effectiveMonthlyRate(0.12)).toBeCloseTo(0.009488792934583046, 12)
  })
})

describe('projection horizon', () => {
  it('defaults to 10 years and allows 1 through 60', () => {
    expect(DEFAULT_PROJECTION_HORIZON_YEARS).toBe(10)
    expect(MIN_PROJECTION_HORIZON_YEARS).toBe(1)
    expect(MAX_PROJECTION_HORIZON_YEARS).toBe(60)

    expect(isValidProjectionHorizon(1)).toBe(true)
    expect(isValidProjectionHorizon(10)).toBe(true)
    expect(isValidProjectionHorizon(60)).toBe(true)
    expect(isValidProjectionHorizon(0)).toBe(false)
    expect(isValidProjectionHorizon(61)).toBe(false)
    expect(isValidProjectionHorizon(1.5)).toBe(false)
    expect(isValidProjectionHorizon(Number.NaN)).toBe(false)
  })

  it('rejects horizons outside 1 to 60 whole years', () => {
    expect(() => runProjection(projectionInput({ horizonYears: 0 }))).toThrow(
      /horizon/i,
    )
    expect(() => runProjection(projectionInput({ horizonYears: 61 }))).toThrow(
      /horizon/i,
    )
    expect(() =>
      runProjection(projectionInput({ horizonYears: 1.5 })),
    ).toThrow(/horizon/i)
  })

  it('parses the horizon field and rejects invalid text', () => {
    expect(parseProjectionHorizonYears('1')).toBe(1)
    expect(parseProjectionHorizonYears('10')).toBe(10)
    expect(parseProjectionHorizonYears('60')).toBe(60)
    expect(parseProjectionHorizonYears('')).toBeNull()
    expect(parseProjectionHorizonYears('0')).toBeNull()
    expect(parseProjectionHorizonYears('61')).toBeNull()
    expect(parseProjectionHorizonYears('1.5')).toBeNull()
    expect(parseProjectionHorizonYears('ten')).toBeNull()
  })
})

describe('runProjection growth', () => {
  it('grows one Account with no Transfers over 1, 10, and 60 years', () => {
    const firstYear = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 1200,
            annualRate: 0.12,
          },
        ],
      }),
    )
    expect(firstYear.endBalances).toEqual({ retirement: 1344 })

    const tenYears = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 10000,
            annualRate: 0.07,
          },
        ],
        horizonYears: 10,
      }),
    )
    expect(tenYears.endBalances).toEqual({ retirement: 19670 })
    expect(tenYears.months).toHaveLength(120)

    const sixtyYears = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 10000,
            annualRate: 0.07,
          },
        ],
        horizonYears: 60,
      }),
    )
    expect(sixtyYears.endBalances).toEqual({ retirement: 579452 })
    expect(sixtyYears.months).toHaveLength(720)
  })

  it('leaves a zero-rate Account unchanged when there are no Transfers', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 10000,
            annualRate: 0,
          },
        ],
        horizonYears: 60,
      }),
    )

    expect(result.endBalances).toEqual({ checking: 10000 })
  })

  it('applies return before Transfers within a month', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 1000,
            annualRate: 0.12,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 0,
            annualRate: 0,
          },
        ],
        transfers: [
          {
            id: 'a-to-b',
            source: { kind: 'account', id: 'a' },
            destination: { kind: 'account', id: 'b' },
            monthlyAmount: 500,
          },
        ],
      }),
    )

    const firstMonth = result.accountMonths
      .filter((row) => row.monthIndex === 1)
      .map((row) => [row.accountId, row.endingBalance])

    expect(Object.fromEntries(firstMonth)).toEqual({ a: 509, b: 500 })
    expect(result.months[0]).toEqual({
      monthIndex: 1,
      year: 2026,
      month: 1,
      startingBalance: 1000,
      returnAmount: 9,
      transfersIn: 500,
      transfersOut: 500,
      endingBalance: 1009,
    })
  })
})

describe('runProjection cash flows', () => {
  it('injects Income into its destination Account', () => {
    const result = runProjection(
      projectionInput({
        incomes: [{ id: 'salary', name: 'Salary', monthlyAmount: 500 }],
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 1000,
            annualRate: 0,
          },
        ],
        transfers: [
          {
            id: 'salary-to-checking',
            source: { kind: 'income', id: 'salary' },
            destination: { kind: 'account', id: 'checking' },
            monthlyAmount: 500,
          },
        ],
      }),
    )

    expect(result.months[0]).toEqual({
      monthIndex: 1,
      year: 2026,
      month: 1,
      startingBalance: 1000,
      returnAmount: 0,
      transfersIn: 500,
      transfersOut: 0,
      endingBalance: 1500,
    })
    expect(result.endBalances).toEqual({ checking: 7000 })
  })

  it('subtracts a funded Costs edge from its funding Account', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 1000,
            annualRate: 0,
          },
        ],
        costs: { funderAccountId: 'checking', monthlyAmount: 300 },
      }),
    )

    expect(result.months[0]).toMatchObject({
      startingBalance: 1000,
      returnAmount: 0,
      transfersIn: 0,
      transfersOut: 300,
      endingBalance: 700,
    })
    expect(result.endBalances).toEqual({ checking: -2600 })
  })

  it('applies no outflow when Costs is unfunded or deleted', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 1000,
            annualRate: 0,
          },
        ],
        costs: null,
      }),
    )

    expect(result.endBalances).toEqual({ checking: 1000 })
  })

  it('allows a negative balance and reports it in rows and end balances', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 100,
            annualRate: 0,
          },
        ],
        costs: { funderAccountId: 'checking', monthlyAmount: 300 },
      }),
    )

    expect(result.months[0]).toMatchObject({
      startingBalance: 100,
      endingBalance: -200,
    })
    expect(result.endBalances).toEqual({ checking: -3500 })
    expect(result.months.every((month) => month.endingBalance < 0)).toBe(true)
  })

  it('ignores Transfers with missing endpoints defensively', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'checking',
            name: 'Checking',
            startingBalance: 1000,
            annualRate: 0,
          },
        ],
        transfers: [
          {
            id: 'missing-income',
            source: { kind: 'income', id: 'ghost' },
            destination: { kind: 'account', id: 'checking' },
            monthlyAmount: 100,
          },
          {
            id: 'missing-source',
            source: { kind: 'account', id: 'ghost' },
            destination: { kind: 'account', id: 'checking' },
            monthlyAmount: 100,
          },
          {
            id: 'missing-destination',
            source: { kind: 'account', id: 'checking' },
            destination: { kind: 'account', id: 'ghost' },
            monthlyAmount: 100,
          },
        ],
      }),
    )

    expect(result.endBalances).toEqual({ checking: 1000 })
    expect(result.months[0]).toMatchObject({
      transfersIn: 0,
      transfersOut: 0,
    })
  })
})

describe('runProjection determinism and rounding', () => {
  const cycleTransfers = [
    {
      id: 'a-to-b',
      source: { kind: 'account' as const, id: 'a' },
      destination: { kind: 'account' as const, id: 'b' },
      monthlyAmount: 100,
    },
    {
      id: 'b-to-a',
      source: { kind: 'account' as const, id: 'b' },
      destination: { kind: 'account' as const, id: 'a' },
      monthlyAmount: 40,
    },
  ]

  function cycleInput(transfers: typeof cycleTransfers): ProjectionInput {
    return projectionInput({
      accounts: [
        {
          id: 'a',
          name: 'A',
          startingBalance: 1000,
          annualRate: 0,
        },
        {
          id: 'b',
          name: 'B',
          startingBalance: 0,
          annualRate: 0,
        },
      ],
      transfers,
    })
  }

  it('produces the same result when Transfer input order changes', () => {
    const forward = runProjection(cycleInput(cycleTransfers))
    const reversed = runProjection(cycleInput([...cycleTransfers].reverse()))

    expect(reversed).toEqual(forward)
    expect(forward.endBalances).toEqual({ a: 280, b: 720 })
  })

  it('rounds starting balances, returns, and each Transfer to whole dollars', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 1000.4,
            annualRate: 0,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 0,
            annualRate: 0,
          },
        ],
        transfers: [
          {
            id: 'a-to-b',
            source: { kind: 'account', id: 'a' },
            destination: { kind: 'account', id: 'b' },
            monthlyAmount: 100.5,
          },
        ],
      }),
    )

    expect(result.months[0]).toEqual({
      monthIndex: 1,
      year: 2026,
      month: 1,
      startingBalance: 1000,
      returnAmount: 0,
      transfersIn: 101,
      transfersOut: 101,
      endingBalance: 1000,
    })
    expect(result.accountMonths.slice(0, 2)).toEqual([
      {
        accountId: 'a',
        accountName: 'A',
        monthIndex: 1,
        year: 2026,
        month: 1,
        startingBalance: 1000,
        returnAmount: 0,
        transfersIn: 0,
        transfersOut: 101,
        endingBalance: 899,
      },
      {
        accountId: 'b',
        accountName: 'B',
        monthIndex: 1,
        year: 2026,
        month: 1,
        startingBalance: 0,
        returnAmount: 0,
        transfersIn: 101,
        transfersOut: 0,
        endingBalance: 101,
      },
    ])
  })
})

describe('runProjection breakdown data', () => {
  it('returns per-Account rows month by month and aggregates them', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 1000,
            annualRate: 0,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 0,
            annualRate: 0,
          },
        ],
        transfers: [
          {
            id: 'a-to-b',
            source: { kind: 'account', id: 'a' },
            destination: { kind: 'account', id: 'b' },
            monthlyAmount: 100,
          },
          {
            id: 'b-to-a',
            source: { kind: 'account', id: 'b' },
            destination: { kind: 'account', id: 'a' },
            monthlyAmount: 40,
          },
        ],
      }),
    )

    expect(
      result.accountMonths.map((row) => `${row.monthIndex}:${row.accountId}`),
    ).toEqual([
      '1:a',
      '1:b',
      '2:a',
      '2:b',
      '3:a',
      '3:b',
      '4:a',
      '4:b',
      '5:a',
      '5:b',
      '6:a',
      '6:b',
      '7:a',
      '7:b',
      '8:a',
      '8:b',
      '9:a',
      '9:b',
      '10:a',
      '10:b',
      '11:a',
      '11:b',
      '12:a',
      '12:b',
    ])

    for (const month of result.months) {
      const rows = result.accountMonths.filter(
        (row) => row.monthIndex === month.monthIndex,
      )
      const sum = (key: keyof (typeof rows)[number]) =>
        rows.reduce((total, row) => total + (row[key] as number), 0)

      expect(month.startingBalance).toBe(sum('startingBalance'))
      expect(month.returnAmount).toBe(sum('returnAmount'))
      expect(month.transfersIn).toBe(sum('transfersIn'))
      expect(month.transfersOut).toBe(sum('transfersOut'))
      expect(month.endingBalance).toBe(sum('endingBalance'))
    }

    const lastMonth = result.accountMonths.filter(
      (row) => row.monthIndex === 12,
    )
    expect(result.endBalances).toEqual(
      Object.fromEntries(
        lastMonth.map((row) => [row.accountId, row.endingBalance]),
      ),
    )
  })

  it('labels months starting from the supplied start month', () => {
    const result = runProjection(
      projectionInput({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 0,
            annualRate: 0,
          },
        ],
        startMonth: { year: 2025, month: 11 },
      }),
    )

    expect(result.months.slice(0, 3)).toMatchObject([
      { monthIndex: 1, year: 2025, month: 11 },
      { monthIndex: 2, year: 2025, month: 12 },
      { monthIndex: 3, year: 2026, month: 1 },
    ])
  })
})

describe('nextCalendarMonth', () => {
  it('returns the month after the reference date', () => {
    expect(nextCalendarMonth(new Date(2026, 0, 31))).toEqual({
      year: 2026,
      month: 2,
    })
  })

  it('rolls over into the next year', () => {
    expect(nextCalendarMonth(new Date(2025, 11, 15))).toEqual({
      year: 2026,
      month: 1,
    })
  })
})
