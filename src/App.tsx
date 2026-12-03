import { useCallback, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/app/AppShell'
import { SnapshotContext } from '@/app/SnapshotContext'
import { Button } from '@/components/ui/button'
import {
  clearSnapshot,
  loadSnapshot,
  saveSnapshot,
  type SnapshotLoadError,
} from '@/data/storage'
import { useDebouncedAutosave } from '@/data/useDebouncedAutosave'
import { createEmptySnapshot, updateProfile } from '@/domain/snapshot'
import {
  addAccount as addAccountToSnapshot,
  addIncome as addIncomeToSnapshot,
  addTransfer as addTransferToSnapshot,
  deleteAccount as deleteAccountFromSnapshot,
  deleteIncome as deleteIncomeFromSnapshot,
  deleteTransfer as deleteTransferFromSnapshot,
  updateAccount as updateAccountInSnapshot,
  updateIncome as updateIncomeInSnapshot,
  updateTransfer as updateTransferInSnapshot,
} from '@/domain/accountMap'
import { updateBudget as updateBudgetInSnapshot } from '@/domain/budget'
import {
  deleteCostsNode as deleteCostsNodeFromSnapshot,
  restoreCostsNode as restoreCostsNodeInSnapshot,
  setCostsFundingAccount as setCostsFundingAccountInSnapshot,
} from '@/domain/costs'
import { addSavingsGoal as addSavingsGoalToSnapshot } from '@/domain/savingsGoals'
import { markSetupComplete } from '@/domain/setup'
import { movePriorityItem as movePriorityItemInSnapshot } from '@/domain/shortTerm'
import type {
  Account,
  Budget,
  Income,
  Profile,
  SavingsGoal,
  Snapshot,
  Transfer,
} from '@/domain/types'
import { AccountMapView } from '@/views/AccountMapView'
import { DashboardView } from '@/views/DashboardView'
import { LandingView } from '@/views/LandingView'
import { RetirementPlannerView } from '@/views/RetirementPlannerView'
import { SetupView } from '@/views/SetupView'

type AppState =
  | { status: 'ready'; snapshot: Snapshot; hasSavedPlan: boolean }
  | { status: 'error'; error: SnapshotLoadError }

function loadInitialState(): AppState {
  const result = loadSnapshot()

  if (result.status === 'ok') {
    return { status: 'ready', snapshot: result.snapshot, hasSavedPlan: true }
  }

  if (result.status === 'empty') {
    return {
      status: 'ready',
      snapshot: createEmptySnapshot(),
      hasSavedPlan: false,
    }
  }

  return { status: 'error', error: result.error }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const snapshot = state.status === 'ready' ? state.snapshot : null

  useDebouncedAutosave(snapshot)

  const commit = useCallback(
    (nextSnapshot: Snapshot) => {
      if (state.status !== 'ready') {
        return
      }

      saveSnapshot(nextSnapshot)
      setState({
        status: 'ready',
        snapshot: nextSnapshot,
        hasSavedPlan: true,
      })
    },
    [state],
  )

  const mutate = useCallback(
    (mutator: (snapshot: Snapshot) => Snapshot) => {
      if (state.status !== 'ready') {
        return
      }

      commit(mutator(state.snapshot))
    },
    [state, commit],
  )

  const updateProfileValues = useCallback(
    (patch: Partial<Profile>) => {
      mutate((current) => updateProfile(current, patch))
    },
    [mutate],
  )

  const addAccount = useCallback(
    (account: Account) => {
      mutate((current) => addAccountToSnapshot(current, account))
    },
    [mutate],
  )

  const updateAccount = useCallback(
    (id: string, patch: Partial<Account>) => {
      mutate((current) => updateAccountInSnapshot(current, id, patch))
    },
    [mutate],
  )

  const deleteAccount = useCallback(
    (id: string) => {
      mutate((current) => deleteAccountFromSnapshot(current, id))
    },
    [mutate],
  )

  const addIncome = useCallback(
    (income: Income) => {
      mutate((current) => addIncomeToSnapshot(current, income))
    },
    [mutate],
  )

  const updateIncome = useCallback(
    (id: string, patch: Partial<Income>) => {
      mutate((current) => updateIncomeInSnapshot(current, id, patch))
    },
    [mutate],
  )

  const deleteIncome = useCallback(
    (id: string) => {
      mutate((current) => deleteIncomeFromSnapshot(current, id))
    },
    [mutate],
  )

  const addTransfer = useCallback(
    (transfer: Transfer) => {
      mutate((current) => addTransferToSnapshot(current, transfer))
    },
    [mutate],
  )

  const updateTransfer = useCallback(
    (id: string, patch: Partial<Transfer>) => {
      mutate((current) => updateTransferInSnapshot(current, id, patch))
    },
    [mutate],
  )

  const deleteTransfer = useCallback(
    (id: string) => {
      mutate((current) => deleteTransferFromSnapshot(current, id))
    },
    [mutate],
  )

  const setCostsFundingAccount = useCallback(
    (accountId: string | null) => {
      mutate((current) => setCostsFundingAccountInSnapshot(current, accountId))
    },
    [mutate],
  )

  const deleteCostsNode = useCallback(() => {
    mutate((current) => deleteCostsNodeFromSnapshot(current))
  }, [mutate])

  const restoreCostsNode = useCallback(() => {
    mutate((current) => restoreCostsNodeInSnapshot(current))
  }, [mutate])

  const movePriorityItem = useCallback(
    (id: string, direction: 'up' | 'down') => {
      mutate((current) => movePriorityItemInSnapshot(current, id, direction))
    },
    [mutate],
  )

  const addSavingsGoal = useCallback(
    (goal: SavingsGoal) => {
      mutate((current) => addSavingsGoalToSnapshot(current, goal))
    },
    [mutate],
  )

  const updateBudget = useCallback(
    (patch: Partial<Budget>) => {
      mutate((current) => updateBudgetInSnapshot(current, patch))
    },
    [mutate],
  )

  const completeSetup = useCallback(
    (nextSnapshot: Snapshot) => {
      if (state.status !== 'ready') {
        return
      }

      const completed = markSetupComplete(
        nextSnapshot,
        new Date().toISOString(),
      )
      commit(completed)
    },
    [state, commit],
  )

  if (state.status === 'error') {
    return (
      <LoadErrorScreen
        error={state.error}
        onReset={() => {
          clearSnapshot()
          setState({
            status: 'ready',
            snapshot: createEmptySnapshot(),
            hasSavedPlan: false,
          })
        }}
      />
    )
  }

  return (
    <SnapshotContext.Provider
      value={{
        snapshot: state.snapshot,
        hasSavedPlan: state.hasSavedPlan,
        updateProfile: updateProfileValues,
        addAccount,
        updateAccount,
        deleteAccount,
        addIncome,
        updateIncome,
        deleteIncome,
        addTransfer,
        updateTransfer,
        deleteTransfer,
        setCostsFundingAccount,
        deleteCostsNode,
        restoreCostsNode,
        movePriorityItem,
        addSavingsGoal,
        updateBudget,
        completeSetup,
      }}
    >
      <AppShell>
        <Routes>
          <Route path="/" element={<LandingView />} />
          <Route path="/setup" element={<SetupView />} />
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/map" element={<AccountMapView />} />
          <Route path="/retirement" element={<RetirementPlannerView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </SnapshotContext.Provider>
  )
}

function LoadErrorScreen({
  error,
  onReset,
}: {
  error: SnapshotLoadError
  onReset: () => void
}) {
  return (
    <main className="min-h-screen bg-background p-8">
      <h1 className="text-4xl">Blueprint Personal Finance</h1>
      <div
        role="alert"
        className="mt-6 max-w-2xl border-2 border-border bg-secondary-background p-4 shadow-shadow"
      >
        <h2 className="text-2xl">We could not load your saved plan.</h2>
        <p className="mt-3">{error.message}</p>

        {error.type === 'malformed' && error.issues ? (
          <ul className="mt-3 list-disc space-y-1 pl-6 text-sm">
            {error.issues.map((issue) => (
              <li key={`${issue.path}-${issue.message}`}>
                {issue.path}: {issue.message}
              </li>
            ))}
          </ul>
        ) : null}

        <p className="mt-3">
          Your saved data has not been changed. Reset clears it and starts a
          fresh plan.
        </p>
        <Button className="mt-4" onClick={onReset}>
          Reset saved data
        </Button>
      </div>
    </main>
  )
}
