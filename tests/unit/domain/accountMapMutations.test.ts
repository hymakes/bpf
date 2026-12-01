import { describe, expect, it } from 'vitest'
import {
  accountFieldErrors,
  addAccount,
  addIncome,
  addTransfer,
  deleteAccount,
  deleteIncome,
  deleteTransfer,
  getIncomeOverAllocationWarnings,
  getIncomeOverage,
  incomeFieldErrors,
  transferFieldErrors,
  updateAccount,
  updateIncome,
  updateTransfer,
} from '@/domain/accountMap'
import { createAccount } from '@/domain/accounts'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot, Transfer } from '@/domain/types'

function withNodes(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.accounts = [
    createAccount({
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 100,
    }),
    createAccount({
      id: 'savings',
      name: 'Savings',
      accountTypeId: 'savings',
      balance: 200,
    }),
  ]
  snapshot.incomes = [
    { id: 'salary', name: 'Salary', monthlyAmount: 5000 },
    { id: 'side', name: 'Side', monthlyAmount: 1000 },
  ]
  return snapshot
}

function transfer(
  id: string,
  source: Transfer['source'],
  destination: Transfer['destination'],
  monthlyAmount = 100,
): Transfer {
  return { id, source, destination, monthlyAmount }
}

describe('account mutations', () => {
  it('adds an Account without mutating the input', () => {
    const snapshot = createEmptySnapshot()
    const account = createAccount({
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 100,
    })

    const next = addAccount(snapshot, account)

    expect(next.accounts).toEqual([account])
    expect(snapshot.accounts).toEqual([])
    expect(next.profile).toBe(snapshot.profile)
  })

  it('updates only the supplied Account fields', () => {
    const next = updateAccount(withNodes(), 'checking', { name: 'Everyday' })

    expect(next.accounts[0]).toMatchObject({
      id: 'checking',
      name: 'Everyday',
      accountTypeId: 'cash',
      balance: 100,
      annualRate: 0,
      taxOnWithdrawal: false,
    })
    expect(next.accounts[1].name).toBe('Savings')
  })

  it('deletes an Account and every Transfer connected to it', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }),
      transfer('b', { kind: 'account', id: 'checking' }, { kind: 'account', id: 'savings' }),
      transfer('c', { kind: 'account', id: 'savings' }, { kind: 'account', id: 'checking' }),
      transfer('d', { kind: 'income', id: 'side' }, { kind: 'account', id: 'savings' }),
    ]

    const next = deleteAccount(snapshot, 'checking')

    expect(next.accounts.map((a) => a.id)).toEqual(['savings'])
    expect(next.transfers.map((t) => t.id)).toEqual(['d'])
    expect(snapshot.transfers).toHaveLength(4)
  })

  it('rejects unknown Account Types and invalid Account fields', () => {
    const snapshot = createEmptySnapshot()
    const account = createAccount({
      id: 'mystery',
      name: 'Mystery',
      accountTypeId: 'unknown',
      balance: 0,
    })

    expect(() => addAccount(snapshot, account)).toThrow(/account type/i)
    expect(() =>
      addAccount(snapshot, {
        ...account,
        id: 'bad-balance',
        accountTypeId: 'cash',
        balance: -1,
      }),
    ).toThrow(/balance/i)
    expect(() =>
      addAccount(snapshot, { ...account, id: 'blank', accountTypeId: 'cash', name: ' ' }),
    ).toThrow(/name/i)
  })

  it('clears Costs funding references without auto-selecting a new funder', () => {
    const snapshot = withNodes()
    snapshot.costs = {
      included: true,
      fundingAccountId: 'checking',
      previousFundingAccountId: 'savings',
    }

    const next = deleteAccount(snapshot, 'checking')

    expect(next.costs).toEqual({
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: 'savings',
    })
    expect(next.accounts.map((a) => a.id)).toEqual(['savings'])

    const afterBoth = deleteAccount(next, 'savings')

    expect(afterBoth.costs).toEqual({
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: null,
    })
  })
})

describe('income mutations', () => {
  it('adds, updates, and deletes Income without balance, rate, or tax fields', () => {
    const next = addIncome(createEmptySnapshot(), {
      id: 'salary',
      name: 'Salary',
      monthlyAmount: 5000,
    })
    expect(next.incomes).toEqual([
      { id: 'salary', name: 'Salary', monthlyAmount: 5000 },
    ])

    const updated = updateIncome(next, 'salary', { monthlyAmount: 6000 })
    expect(updated.incomes[0].monthlyAmount).toBe(6000)
    expect(Object.keys(updated.incomes[0]).sort()).toEqual([
      'id',
      'monthlyAmount',
      'name',
    ])
  })

  it('deletes an Income and every Transfer connected to it', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }),
      transfer('b', { kind: 'income', id: 'side' }, { kind: 'account', id: 'savings' }),
      transfer('c', { kind: 'account', id: 'checking' }, { kind: 'account', id: 'savings' }),
    ]

    const next = deleteIncome(snapshot, 'salary')

    expect(next.incomes.map((i) => i.id)).toEqual(['side'])
    expect(next.transfers.map((t) => t.id)).toEqual(['b', 'c'])
  })
})

describe('transfer mutations', () => {
  it('adds Income -> Account and Account -> Account Transfers', () => {
    const next = addTransfer(
      withNodes(),
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }),
    )
    const withCycle = addTransfer(
      next,
      transfer('b', { kind: 'account', id: 'checking' }, { kind: 'account', id: 'savings' }, 25),
    )
    const withCycleBack = addTransfer(
      withCycle,
      transfer('c', { kind: 'account', id: 'savings' }, { kind: 'account', id: 'checking' }, 25),
    )

    expect(withCycleBack.transfers.map((t) => t.id)).toEqual(['a', 'b', 'c'])
  })

  it('updates a Transfer and deletes it without touching its endpoints', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }),
    ]

    const updated = updateTransfer(snapshot, 'a', { monthlyAmount: 250 })
    expect(updated.transfers[0].monthlyAmount).toBe(250)
    expect(updated.accounts).toBe(snapshot.accounts)
    expect(updated.incomes).toBe(snapshot.incomes)

    const deleted = deleteTransfer(updated, 'a')
    expect(deleted.transfers).toEqual([])
    expect(deleted.accounts).toHaveLength(2)
    expect(deleted.incomes).toHaveLength(2)
  })

  it('rejects zero or negative amounts, self-transfers, and missing endpoints', () => {
    const snapshot = withNodes()
    const source = { kind: 'account', id: 'checking' } as const
    const destination = { kind: 'account', id: 'savings' } as const

    expect(() => addTransfer(snapshot, transfer('zero', source, destination, 0))).toThrow(/positive/i)
    expect(() => addTransfer(snapshot, transfer('neg', source, destination, -5))).toThrow(/positive/i)
    expect(() =>
      addTransfer(snapshot, transfer('self', source, { kind: 'account', id: 'checking' })),
    ).toThrow(/self/i)
    expect(() =>
      addTransfer(snapshot, transfer('missing', { kind: 'account', id: 'nope' }, destination)),
    ).toThrow(/endpoint/i)
    expect(() =>
      addTransfer(snapshot, transfer('missing-income', { kind: 'income', id: 'nope' }, destination)),
    ).toThrow(/endpoint/i)
  })

  it('rejects Transfers whose destination is not an Account', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('t1', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }),
    ]
    const incomeDestination = {
      kind: 'income',
      id: 'side',
    } as Transfer['destination']

    expect(() =>
      addTransfer(
        snapshot,
        transfer('income-to-income', { kind: 'income', id: 'salary' }, incomeDestination),
      ),
    ).toThrow(/destination/i)
    expect(() =>
      updateTransfer(snapshot, 't1', { destination: incomeDestination }),
    ).toThrow(/destination/i)
  })
})

describe('income over-allocation warning', () => {
  it('reports the offending Income and overage without changing the graph', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }, 4000),
      transfer('b', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'savings' }, 2000),
      transfer('c', { kind: 'income', id: 'side' }, { kind: 'account', id: 'checking' }, 800),
    ]

    expect(getIncomeOverAllocationWarnings(snapshot)).toEqual([
      { incomeId: 'salary', overage: 1000 },
    ])
    expect(snapshot.transfers).toHaveLength(3)
  })

  it('answers the overage for a single Income', () => {
    const snapshot = withNodes()
    snapshot.transfers = [
      transfer('a', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }, 6000),
    ]

    expect(getIncomeOverage(snapshot, 'salary')).toBe(1000)
    expect(getIncomeOverage(snapshot, 'side')).toBeNull()
    expect(getIncomeOverage(snapshot, 'missing')).toBeNull()
  })
})

describe('field error validators', () => {
  it('maps Account rule breaches to named fields', () => {
    const account = createAccount({
      id: 'a1',
      name: ' ',
      accountTypeId: 'unknown',
      balance: -1,
    })

    const fields = accountFieldErrors(account).map((issue) => issue.field)

    expect(fields).toEqual(['name', 'accountTypeId', 'balance'])
  })

  it('maps Income rule breaches to named fields', () => {
    const fields = incomeFieldErrors({ id: 'i1', name: ' ', monthlyAmount: -1 }).map(
      (issue) => issue.field,
    )

    expect(fields).toEqual(['name', 'monthlyAmount'])
  })

  it('maps Transfer rule breaches to named fields', () => {
    const snapshot = withNodes()
    const fields = transferFieldErrors(
      snapshot,
      transfer('t', { kind: 'income', id: 'salary' }, {
        kind: 'income',
        id: 'side',
      } as Transfer['destination']),
    ).map((issue) => issue.field)
    const zeroAmount = transferFieldErrors(
      snapshot,
      transfer('t2', { kind: 'income', id: 'salary' }, { kind: 'account', id: 'checking' }, 0),
    ).map((issue) => issue.field)

    expect(fields).toEqual(['destination'])
    expect(zeroAmount).toEqual(['monthlyAmount'])
  })
})
