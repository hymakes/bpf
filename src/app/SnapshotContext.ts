import { createContext, useContext } from 'react'
import type { Account, Snapshot } from '@/domain/types'

export interface SnapshotContextValue {
  snapshot: Snapshot
  hasSavedPlan: boolean
  addAccount: (account: Account) => void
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
