export type AccountTypeId = string

export type AccountTypeCategory = 'cash' | 'investment'

export interface AccountTypeConfig {
  id: AccountTypeId
  label: string
  category: AccountTypeCategory
  taxAdvantaged: boolean
  defaultTaxOnWithdrawal: boolean
}

export interface Account {
  id: string
  name: string
  accountTypeId: AccountTypeId
  balance: number
  annualRate: number
  taxOnWithdrawal: boolean
}

export interface Income {
  id: string
  name: string
  monthlyAmount: number
}

export type TransferEndpoint =
  | { kind: 'account'; id: string }
  | { kind: 'income'; id: string }
  | { kind: 'costs' }

export interface Transfer {
  id: string
  source: TransferEndpoint
  destination: TransferEndpoint
  monthlyAmount: number
}

export interface CostsState {
  included: boolean
  fundingAccountId: string | null
  previousFundingAccountId: string | null
}

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number | null
  currentSaved: number
  targetDate: string | null
}

export interface Budget {
  housing: number
  food: number
  transportation: number
  utilities: number
  insurance: number
  subscriptions: number
}

export interface Profile {
  currentAge: number | null
  retirementAge: number
  inflationRate: number
  includeInflation: boolean
  includeOngoingTransfers: boolean
  withdrawalRate: number
  effectiveWithdrawalTaxRate: number
  emergencyTargetMonths: number
  retirementIncomeTarget: number
  lastReviewAt: string | null
}

export interface Snapshot {
  schemaVersion: number
  profile: Profile
  budget: Budget
  accounts: Account[]
  incomes: Income[]
  transfers: Transfer[]
  costs: CostsState
  savingsGoals: SavingsGoal[]
  priorityOrder: string[]
}
