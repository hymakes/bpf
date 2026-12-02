import { describe, expect, it } from 'vitest'
import {
  buildRetirementPlanInput,
  effectiveRetirementIncomeTarget,
  eligibleOngoingTransfers,
  liveRetirementIncomeTarget,
  retirementIncomeTargetAtAge,
  runRetirementProjection,
  startingPortfolio,
  validateRetirementAges,
  type RetirementPlanInput,
} from '@/domain/retirement'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, Snapshot, Transfer } from '@/domain/types'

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

function cashAccount(id: string, balance: number): Account {
  return account(id, { accountTypeId: 'cash', balance })
}

function transfer(
  id: string,
  source: Transfer['source'],
  destination: Transfer['destination'],
  monthlyAmount = 100,
): Transfer {
  return { id, source, destination, monthlyAmount }
}

function plan(
  overrides: Partial<RetirementPlanInput> = {},
): RetirementPlanInput {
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
    currentAge: 64,
    retirementAge: 65,
    inflationRate: 0.025,
    includeInflation: true,
    includeOngoingTransfers: false,
    withdrawalRate: 0,
    effectiveWithdrawalTaxRate: 0,
    retirementIncomeTarget: 0,
    ...overrides,
  }
}

function snapshotWith(mutate: (snapshot: Snapshot) => void): Snapshot {
  const snapshot = createEmptySnapshot()
  mutate(snapshot)
  return snapshot
}

describe('startingPortfolio', () => {
  it('sums Investment Accounts only', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [
        cashAccount('checking', 5000),
        account('brokerage', { balance: 1000 }),
        account('401k', { accountTypeId: '401k', balance: 2000 }),
      ]
    })

    expect(startingPortfolio(snapshot)).toBe(3000)
    expect(buildRetirementPlanInput(snapshot).accounts.map((a) => a.id)).toEqual(
      ['brokerage', '401k'],
    )
  })
})

describe('runRetirementProjection growth', () => {
  it('grows each Investment Account at its own annual rate', () => {
    const result = runRetirementProjection(
      plan({
        currentAge: 60,
        retirementAge: 62,
        accounts: [
          {
            id: 'growth',
            name: 'Growth',
            startingBalance: 1000,
            annualRate: 0.1,
            taxOnWithdrawal: false,
          },
          {
            id: 'flat',
            name: 'Flat',
            startingBalance: 2000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
      }),
    )

    expect(result.startingPortfolio).toBe(3000)
    expect(result.years[0]).toMatchObject({
      age: 60,
      startingPortfolio: 3000,
      grossWithdrawal: 0,
      tax: 0,
      netIncome: 0,
      endingPortfolio: 3100,
    })
    expect(result.years[1]).toMatchObject({
      age: 61,
      startingPortfolio: 3100,
      endingPortfolio: 3210,
    })
    expect(result.years[2]).toMatchObject({
      age: 62,
      startingPortfolio: 3210,
      endingPortfolio: expect.closeTo(3331, 9),
    })
  })

  it('runs the yearly series from the current age through age 100', () => {
    const result = runRetirementProjection(
      plan({
        currentAge: 99,
        retirementAge: 100,
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 0,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
      }),
    )

    expect(result.years.map((year) => year.age)).toEqual([99, 100])
  })
})

describe('liveRetirementIncomeTarget', () => {
  it('is Monthly Costs × 12 even when a saved target exists', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.retirementIncomeTarget = 50000
    })

    expect(liveRetirementIncomeTarget(snapshot)).toBe(12000)
  })

  it('is zero when Monthly Costs are zero', () => {
    expect(liveRetirementIncomeTarget(createEmptySnapshot())).toBe(0)
  })
})

describe('effectiveRetirementIncomeTarget', () => {
  it('uses a saved non-zero target first', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.profile.retirementIncomeTarget = 50000
    })

    expect(effectiveRetirementIncomeTarget(snapshot)).toBe(50000)
  })

  it('falls back to Monthly Costs × 12 while the saved target is zero', () => {
    const snapshot = snapshotWith((current) => {
      current.budget.housing = 1000
      current.budget.food = 200
      current.profile.retirementIncomeTarget = 0
    })

    expect(effectiveRetirementIncomeTarget(snapshot)).toBe(14400)
  })

  it('returns zero when the saved target and Monthly Costs are both zero', () => {
    expect(effectiveRetirementIncomeTarget(createEmptySnapshot())).toBe(0)
  })
})

describe('retirementIncomeTargetAtAge', () => {
  it('inflates the target when Include inflation is on', () => {
    expect(
      retirementIncomeTargetAtAge(10000, 25, 65, 0.025, true),
    ).toBeCloseTo(26850.64, 1)
  })

  it('keeps the target flat when Include inflation is off', () => {
    expect(retirementIncomeTargetAtAge(10000, 25, 65, 0.025, false)).toBe(
      10000,
    )
  })
})

describe('ongoing Transfers', () => {
  it('has no effect when the toggle is off', () => {
    const result = runRetirementProjection(
      plan({
        transfers: [
          {
            source: { kind: 'income', id: 'salary' },
            destination: { kind: 'account', id: 'retirement' },
            monthlyAmount: 100,
          },
        ],
        includeOngoingTransfers: false,
      }),
    )

    expect(result.years.find((year) => year.age === 65)?.startingPortfolio).toBe(
      1000,
    )
  })

  it('applies Income-to-Investment Transfers monthly when the toggle is on', () => {
    const result = runRetirementProjection(
      plan({
        transfers: [
          {
            source: { kind: 'income', id: 'salary' },
            destination: { kind: 'account', id: 'retirement' },
            monthlyAmount: 100,
          },
        ],
        includeOngoingTransfers: true,
      }),
    )

    expect(result.years.find((year) => year.age === 65)?.startingPortfolio).toBe(
      2200,
    )
  })

  it('moves Investment-to-Investment Transfers between both Accounts', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 0,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        transfers: [
          {
            source: { kind: 'account', id: 'a' },
            destination: { kind: 'account', id: 'b' },
            monthlyAmount: 50,
          },
        ],
        includeOngoingTransfers: true,
      }),
    )

    const retirementYear = result.years.find((year) => year.age === 65)
    expect(retirementYear?.perAccount).toMatchObject([
      { accountId: 'a', startingBalance: 400 },
      { accountId: 'b', startingBalance: 600 },
    ])
    expect(retirementYear?.startingPortfolio).toBe(1000)
  })

  it('applies an Investment-to-cash Transfer to the Investment Account', () => {
    const result = runRetirementProjection(
      plan({
        transfers: [
          {
            source: { kind: 'account', id: 'retirement' },
            destination: { kind: 'account', id: 'checking' },
            monthlyAmount: 100,
          },
        ],
        includeOngoingTransfers: true,
      }),
    )

    expect(result.years.find((year) => year.age === 65)?.startingPortfolio).toBe(
      -200,
    )
  })

  it('ignores Transfers that only touch cash, Income, or Costs', () => {
    const result = runRetirementProjection(
      plan({
        transfers: [
          {
            source: { kind: 'account', id: 'checking' },
            destination: { kind: 'account', id: 'savings' },
            monthlyAmount: 100,
          },
          {
            source: { kind: 'income', id: 'salary' },
            destination: { kind: 'account', id: 'checking' },
            monthlyAmount: 100,
          },
        ],
        includeOngoingTransfers: true,
      }),
    )

    expect(result.years.find((year) => year.age === 65)?.startingPortfolio).toBe(
      1000,
    )
  })
})

describe('eligibleOngoingTransfers', () => {
  it('includes Transfers with an Investment source or destination', () => {
    const snapshot = snapshotWith((current) => {
      current.accounts = [
        cashAccount('checking', 1000),
        cashAccount('savings', 1000),
        account('brokerage', { balance: 1000 }),
      ]
      current.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 1000 }]
      current.transfers = [
        transfer(
          'cash-to-cash',
          { kind: 'account', id: 'checking' },
          { kind: 'account', id: 'savings' },
        ),
        transfer(
          'income-to-cash',
          { kind: 'income', id: 'salary' },
          { kind: 'account', id: 'checking' },
        ),
        transfer(
          'cash-to-investment',
          { kind: 'account', id: 'checking' },
          { kind: 'account', id: 'brokerage' },
        ),
        transfer(
          'income-to-investment',
          { kind: 'income', id: 'salary' },
          { kind: 'account', id: 'brokerage' },
        ),
        transfer(
          'investment-to-cash',
          { kind: 'account', id: 'brokerage' },
          { kind: 'account', id: 'checking' },
        ),
        transfer(
          'zero-amount',
          { kind: 'income', id: 'salary' },
          { kind: 'account', id: 'brokerage' },
          0,
        ),
        transfer(
          'negative-amount',
          { kind: 'income', id: 'salary' },
          { kind: 'account', id: 'brokerage' },
          -100,
        ),
      ]
    })

    expect(eligibleOngoingTransfers(snapshot).map((item) => item.id)).toEqual([
      'cash-to-investment',
      'income-to-investment',
      'investment-to-cash',
    ])
  })
})

describe('drawdown', () => {
  it('withdraws at the start of the year, then applies the return', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 10000,
            annualRate: 0.1,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.04,
      }),
    )

    expect(result.years.find((year) => year.age === 65)).toMatchObject({
      // One accumulation year grows the balance to 11000 before retirement.
      // Withdrawing 4% at the start of the year then growing the remainder
      // gives 11616; returning first then withdrawing would give 11660.
      startingPortfolio: 11000,
      grossWithdrawal: 440,
      tax: 0,
      netIncome: 440,
      endingPortfolio: expect.closeTo(11616, 9),
    })
  })

  it('draws equal dollar shares across Accounts with balances', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.1,
      }),
    )

    const retirementYear = result.years.find((year) => year.age === 65)
    expect(retirementYear?.grossWithdrawal).toBe(200)
    expect(retirementYear?.perAccount).toMatchObject([
      { accountId: 'a', grossWithdrawal: 100, endingBalance: 900 },
      { accountId: 'b', grossWithdrawal: 100, endingBalance: 900 },
    ])
  })

  it('redistributes shortfalls equally, repeating until the withdrawal is met', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'a',
            name: 'A',
            startingBalance: 10,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
          {
            id: 'b',
            name: 'B',
            startingBalance: 20,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
          {
            id: 'c',
            name: 'C',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.1,
      }),
    )

    const retirementYear = result.years.find((year) => year.age === 65)
    expect(retirementYear?.grossWithdrawal).toBeCloseTo(103, 10)
    expect(
      retirementYear?.perAccount.map((row) => [
        row.accountId,
        row.grossWithdrawal,
        row.endingBalance,
      ]),
    ).toEqual([
      ['a', 10, 0],
      ['b', 20, 0],
      ['c', 73, 927],
    ])
  })

  it('taxes each Account only when its taxOnWithdrawal flag is true', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'taxable',
            name: 'Taxable',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: true,
          },
          {
            id: 'tax-free',
            name: 'Tax-free',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.1,
        effectiveWithdrawalTaxRate: 0.25,
      }),
    )

    const retirementYear = result.years.find((year) => year.age === 65)
    expect(retirementYear).toMatchObject({
      grossWithdrawal: 200,
      tax: 25,
      netIncome: 175,
    })
    expect(retirementYear?.perAccount).toMatchObject([
      { accountId: 'taxable', grossWithdrawal: 100, tax: 25 },
      { accountId: 'tax-free', grossWithdrawal: 100, tax: 0 },
    ])
  })

  it('stops withdrawing once every Account is exhausted', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 1000,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 2,
      }),
    )

    expect(result.years.find((year) => year.age === 65)).toMatchObject({
      startingPortfolio: 1000,
      grossWithdrawal: 1000,
      netIncome: 1000,
      endingPortfolio: 0,
    })
    expect(result.years.find((year) => year.age === 66)).toMatchObject({
      startingPortfolio: 0,
      grossWithdrawal: 0,
      tax: 0,
      netIncome: 0,
      endingPortfolio: 0,
    })
  })

  it('handles a zero portfolio', () => {
    const result = runRetirementProjection(
      plan({
        accounts: [
          {
            id: 'retirement',
            name: 'Retirement',
            startingBalance: 0,
            annualRate: 0,
            taxOnWithdrawal: false,
          },
        ],
        withdrawalRate: 0.04,
      }),
    )

    expect(result.startingPortfolio).toBe(0)
    expect(
      result.years
        .filter((year) => year.age >= 65)
        .every(
          (year) =>
            year.grossWithdrawal === 0 &&
            year.tax === 0 &&
            year.netIncome === 0 &&
            year.endingPortfolio === 0,
        ),
    ).toBe(true)
  })
})

describe('validateRetirementAges', () => {
  it('rejects Current age outside 18–99 or when missing', () => {
    expect(validateRetirementAges(17, 65).currentAge).toMatch(/18/)
    expect(validateRetirementAges(100, 101).currentAge).toMatch(/99/)
    expect(validateRetirementAges(null, 65).currentAge).toMatch(/required/i)
  })

  it('rejects Retirement age at or below Current age', () => {
    expect(validateRetirementAges(65, 65).retirementAge).toMatch(/66/)
    expect(validateRetirementAges(65, 64).retirementAge).toMatch(/66/)
  })

  it('rejects Retirement age above 100', () => {
    expect(validateRetirementAges(65, 101).retirementAge).toMatch(/100/)
  })

  it('accepts the full valid boundary range', () => {
    expect(validateRetirementAges(18, 19).valid).toBe(true)
    expect(validateRetirementAges(99, 100).valid).toBe(true)
  })
})
