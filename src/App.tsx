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
import { createEmptySnapshot } from '@/domain/snapshot'
import { withAccount } from '@/domain/accounts'
import { markSetupComplete } from '@/domain/setup'
import type { Account, Snapshot } from '@/domain/types'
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

  const addAccount = useCallback(
    (account: Account) => {
      if (state.status !== 'ready') {
        return
      }

      const nextSnapshot = withAccount(state.snapshot, account)
      saveSnapshot(nextSnapshot)
      setState({
        status: 'ready',
        snapshot: nextSnapshot,
        hasSavedPlan: true,
      })
    },
    [state],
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
      saveSnapshot(completed)
      setState({ status: 'ready', snapshot: completed, hasSavedPlan: true })
    },
    [state],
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
        addAccount,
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
