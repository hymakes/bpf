import { accountTypesById } from './accountTypes'
import type { Account, AccountTypeId } from './types'

export interface NewAccountInput {
  id: string
  name: string
  accountTypeId: AccountTypeId
  balance: number
}

export function createAccount(input: NewAccountInput): Account {
  const accountType = accountTypesById.get(input.accountTypeId)

  return {
    id: input.id,
    name: input.name,
    accountTypeId: input.accountTypeId,
    balance: input.balance,
    annualRate: 0,
    taxOnWithdrawal: accountType?.defaultTaxOnWithdrawal ?? false,
  }
}
