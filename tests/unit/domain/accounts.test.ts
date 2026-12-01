import { describe, expect, it } from 'vitest'
import { createAccount } from '@/domain/accounts'

describe('createAccount', () => {
  it('derives withdrawal-tax defaults from the account type', () => {
    const account = createAccount({
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
    })

    expect(account).toEqual({
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0,
      taxOnWithdrawal: true,
    })
  })

  it('falls back to no withdrawal tax for an unknown account type', () => {
    const account = createAccount({
      id: 'mystery',
      name: 'Mystery',
      accountTypeId: 'unknown',
      balance: 0,
    })

    expect(account.taxOnWithdrawal).toBe(false)
  })
})
