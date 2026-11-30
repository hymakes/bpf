import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  clearSnapshot,
  loadSnapshot,
  type SnapshotLoadError,
} from '@/data/storage'
import { useDebouncedAutosave } from '@/data/useDebouncedAutosave'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

type AppState =
  | { status: 'ready'; snapshot: Snapshot }
  | { status: 'error'; error: SnapshotLoadError }

function loadInitialState(): AppState {
  const result = loadSnapshot()

  if (result.status === 'ok') {
    return { status: 'ready', snapshot: result.snapshot }
  }

  if (result.status === 'empty') {
    return { status: 'ready', snapshot: createEmptySnapshot() }
  }

  return { status: 'error', error: result.error }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState)
  const snapshot = state.status === 'ready' ? state.snapshot : null

  useDebouncedAutosave(snapshot)

  if (state.status === 'error') {
    return (
      <LoadErrorScreen
        error={state.error}
        onReset={() => {
          clearSnapshot()
          setState({ status: 'ready', snapshot: createEmptySnapshot() })
        }}
      />
    )
  }

  return <SkeletonShell />
}

function SkeletonShell() {
  return (
    <main className="min-h-screen bg-background p-8">
      <h1 className="text-4xl">Blueprint Personal Finance</h1>
      <p className="mt-2 max-w-prose">
        The planning skeleton is running. Setup, the dashboard, the account
        map, and the retirement planner arrive in the next slices.
      </p>
      <Button className="mt-6" disabled>
        Start planning
      </Button>
    </main>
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
