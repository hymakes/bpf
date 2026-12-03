import { createContext, useContext } from 'react'
import type {
  Account,
  Budget,
  Income,
  Profile,
  SavingsGoal,
  Snapshot,
  Transfer,
} from '@/domain/types'

export interface SnapshotContextValue {
  snapshot: Snapshot
  hasSavedPlan: boolean
  updateProfile: (patch: Partial<Profile>) => void
  addAccount: (account: Account) => void
  updateAccount: (id: string, patch: Partial<Account>) => void
  deleteAccount: (id: string) => void
  addIncome: (income: Income) => void
  updateIncome: (id: string, patch: Partial<Income>) => void
  deleteIncome: (id: string) => void
  addTransfer: (transfer: Transfer) => void
  updateTransfer: (id: string, patch: Partial<Transfer>) => void
  deleteTransfer: (id: string) => void
  setCostsFundingAccount: (accountId: string | null) => void
  deleteCostsNode: () => void
  restoreCostsNode: () => void
  movePriorityItem: (id: string, direction: 'up' | 'down') => void
  addSavingsGoal: (goal: SavingsGoal) => void
  updateBudget: (patch: Partial<Budget>) => void
  completeSetup: (snapshot: Snapshot) => void
}

export const SnapshotContext = createContext<SnapshotContextValue | null>(null)

export function useSnapshot(): SnapshotContextValue {
  const value = useContext(SnapshotContext)
  if (value === null) {
    throw new Error('useSnapshot must be used inside SnapshotContext')
  }
  return value
}
