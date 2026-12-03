import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { STORAGE_KEY, saveSnapshot } from '@/data/storage'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, SavingsGoal, Snapshot } from '@/domain/types'

function account(
  id: string,
  accountTypeId: string,
  balance: number,
): Account {
  return {
    id,
    name: id,
    accountTypeId,
    balance,
    annualRate: 0,
    taxOnWithdrawal: false,
  }
}

function goal(id: string, overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id,
    name: id,
    targetAmount: 1000,
    currentSaved: 0,
    targetDate: null,
    ...overrides,
  }
}

function seedSnapshot(mutate: (snapshot: Snapshot) => void): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
  mutate(snapshot)
  saveSnapshot(snapshot)
  return snapshot
}

function storedSnapshot(): Snapshot {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string) as Snapshot
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <App />
    </MemoryRouter>,
  )
}

function shortTermCard(): HTMLElement {
  return screen
    .getByRole('heading', { name: 'Short-term rating' })
    .closest('[data-slot="card"]') as HTMLElement
}

function fundedSeed(): Snapshot {
  return seedSnapshot((snapshot) => {
    snapshot.budget.housing = 1000
    snapshot.profile.emergencyTargetMonths = 3
    snapshot.accounts = [account('checking', 'cash', 5000)]
    snapshot.savingsGoals = [
      goal('bike', { targetAmount: 1500, currentSaved: 200 }),
      goal('trip', { targetAmount: 2000 }),
    ]
    snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'bike', 'trip']
  })
}

describe('short-term rating and cash reserve allocation', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('shows the emergency percentage, coverage, and funded/unfunded goals', () => {
    fundedSeed()
    renderDashboard()

    const card = shortTermCard()
    expect(within(card).getByText('100% funded')).toBeInTheDocument()
    expect(within(card).getByText('5.0 months')).toBeInTheDocument()
    expect(within(card).getByText(/1 of 2 goals funded/)).toBeInTheDocument()
    expect(
      within(card).getByRole('columnheader', { name: 'Saved so far' }),
    ).toBeInTheDocument()
    expect(
      within(card).getByRole('columnheader', { name: 'Covered by allocation' }),
    ).toBeInTheDocument()

    const bikeRow = screen.getByText('bike').closest('tr') as HTMLElement
    const tripRow = screen.getByText('trip').closest('tr') as HTMLElement
    expect(within(bikeRow).getByText('Funded')).toBeInTheDocument()
    expect(within(bikeRow).getByText('$200')).toBeInTheDocument()
    expect(within(tripRow).getByText('Not funded')).toBeInTheDocument()
  })

  it('reordering persists and changes the allocation', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    const tripRow = () => screen.getByText('trip').closest('tr') as HTMLElement
    expect(within(tripRow()).getByText('Not funded')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Move trip up' }))

    expect(storedSnapshot().priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'trip',
      'bike',
    ])
    expect(within(tripRow()).getByText('Funded')).toBeInTheDocument()
    const bikeRow = screen.getByText('bike').closest('tr') as HTMLElement
    expect(within(bikeRow).getByText('Not funded')).toBeInTheDocument()
  })

  it('disables the up control on the first row and down on the last row', () => {
    fundedSeed()
    renderDashboard()

    expect(
      screen.getByRole('button', { name: 'Move Emergency Fund up' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move trip down' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Move Emergency Fund down' }),
    ).not.toBeDisabled()
  })

  it('edits the Emergency Target months inline and persists it', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    const months = screen.getByLabelText(/emergency target \(months\)/i)
    await user.clear(months)
    await user.type(months, '6')

    expect(storedSnapshot().profile.emergencyTargetMonths).toBe(6)
    expect(within(shortTermCard()).getByText('83% funded')).toBeInTheDocument()
  })

  it('restores the saved Emergency Target when the field is left empty', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    const months = screen.getByLabelText(/emergency target \(months\)/i)
    await user.clear(months)
    await user.tab()

    expect(months).toHaveValue(3)
    expect(storedSnapshot().profile.emergencyTargetMonths).toBe(3)
  })

  it('keeps the add-goal form collapsed until the button is clicked', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    expect(screen.queryByLabelText('Goal name')).not.toBeInTheDocument()
    const toggle = screen.getByRole('button', {
      name: /add a savings goal/i,
    })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')

    await user.click(toggle)
    expect(screen.getByLabelText('Goal name')).toBeInTheDocument()
    const close = screen.getByRole('button', {
      name: /close add goal form/i,
    })
    expect(close).toHaveAttribute('aria-expanded', 'true')

    await user.click(close)
    expect(screen.queryByLabelText('Goal name')).not.toBeInTheDocument()
  })

  it('adds a Savings Goal from the short-term rating card', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    await user.click(
      screen.getByRole('button', { name: /add a savings goal/i }),
    )
    await user.type(screen.getByLabelText('Goal name'), 'New laptop')
    await user.type(screen.getByLabelText('Target amount'), '1200')
    await user.type(screen.getByLabelText('Saved so far'), '200')
    await user.click(screen.getByRole('button', { name: /^add goal$/i }))

    const stored = storedSnapshot()
    const added = stored.savingsGoals.find((goal) => goal.name === 'New laptop')
    expect(added).toMatchObject({
      targetAmount: 1200,
      currentSaved: 200,
      targetDate: null,
    })
    expect(stored.priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      'bike',
      'trip',
      added?.id,
    ])

    const row = screen.getByText('New laptop').closest('tr') as HTMLElement
    expect(within(row).getByText('$1,200')).toBeInTheDocument()
    expect(within(row).getByText('$200')).toBeInTheDocument()
    expect(screen.getByLabelText('Goal name')).toHaveValue('')
  })

  it('adds a goal without a target as a No target row with its task', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    await user.click(
      screen.getByRole('button', { name: /add a savings goal/i }),
    )
    await user.type(screen.getByLabelText('Goal name'), 'Someday')
    await user.click(screen.getByRole('button', { name: /^add goal$/i }))

    const row = screen.getByText('Someday').closest('tr') as HTMLElement
    expect(within(row).getByText('No target')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /complete the target for someday/i }),
    ).toBeInTheDocument()
  })

  it('rejects adding a goal without a name', async () => {
    const user = userEvent.setup()
    fundedSeed()
    renderDashboard()

    await user.click(
      screen.getByRole('button', { name: /add a savings goal/i }),
    )
    await user.click(screen.getByRole('button', { name: /^add goal$/i }))

    expect(
      within(shortTermCard()).getByText('Goal name must not be empty'),
    ).toBeInTheDocument()
    expect(storedSnapshot().savingsGoals).toHaveLength(2)
  })

  it('shows the Emergency Fund row even when there are no Savings Goals', () => {
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1000
      snapshot.accounts = [account('checking', 'cash', 2000)]
    })
    renderDashboard()

    const table = within(shortTermCard()).getByRole('table')
    const row = within(table).getByText('Emergency Fund').closest('tr') as HTMLElement

    expect(within(row).getByText('$2,000')).toBeInTheDocument()
    expect(within(row).getByText('Not funded')).toBeInTheDocument()
    expect(
      within(shortTermCard()).getByRole('link', { name: /add a savings goal/i }),
    ).toBeInTheDocument()
  })

  it('shows a No target row for a goal without a target and keeps its task', () => {
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1000
      snapshot.accounts = [account('checking', 'cash', 5000)]
      snapshot.savingsGoals = [goal('someday', { targetAmount: null })]
      snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'someday']
    })
    renderDashboard()

    const row = screen.getByText('someday').closest('tr') as HTMLElement
    expect(within(row).getByText('No target')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /complete the target for someday/i }),
    ).toBeInTheDocument()
  })

  it('shows add monthly costs instead of dividing by zero', () => {
    seedSnapshot((snapshot) => {
      snapshot.accounts = [account('checking', 'cash', 5000)]
    })
    renderDashboard()

    const card = shortTermCard()
    expect(
      within(card).getByRole('link', { name: /add monthly costs/i }),
    ).toHaveAttribute('href', '/setup?section=budget')
    expect(within(card).getAllByText('Add monthly costs').length).toBeGreaterThan(
      0,
    )
  })

  it('allocates against the target only, not the saved amount', () => {
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1000
      snapshot.profile.emergencyTargetMonths = 0
      snapshot.accounts = [account('checking', 'cash', 1000)]
      snapshot.savingsGoals = [
        goal('over', { targetAmount: 800, currentSaved: 5000 }),
      ]
      snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'over']
    })
    renderDashboard()

    const row = screen.getByText('over').closest('tr') as HTMLElement
    expect(within(row).getByText('Funded')).toBeInTheDocument()
    // Saved so far ($5,000) is shown separately from the allocation ($800).
    expect(within(row).getByText('$5,000')).toBeInTheDocument()
    // Target and covered-by-allocation are both $800, in separate columns.
    expect(within(row).getAllByText('$800')).toHaveLength(2)
  })
})
