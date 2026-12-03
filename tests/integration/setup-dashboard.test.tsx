import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { SETUP_SECTIONS } from '@/app/setupForm'
import { STORAGE_KEY, saveSnapshot } from '@/data/storage'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function renderApp(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  )
}

function mainNav() {
  return within(screen.getByRole('navigation', { name: /main/i }))
}

function storedSnapshot(): Snapshot {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string)
}

function seedSnapshot(mutate: (snapshot: Snapshot) => void = () => {}) {
  const snapshot = createEmptySnapshot()
  mutate(snapshot)
  saveSnapshot(snapshot)
  return snapshot
}

function completeSeed(): Snapshot {
  return seedSnapshot((snapshot) => {
    snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
    snapshot.budget.housing = 1200
    snapshot.accounts = [
      {
        id: 'checking',
        name: 'Checking',
        accountTypeId: 'cash',
        balance: 3000,
        annualRate: 0,
        taxOnWithdrawal: false,
      },
      {
        id: 'brokerage',
        name: 'Brokerage',
        accountTypeId: 'brokerage',
        balance: 10000,
        annualRate: 0.07,
        taxOnWithdrawal: true,
      },
    ]
  })
}

async function advance(user: ReturnType<typeof userEvent.setup>, steps = 1) {
  for (let step = 0; step < steps; step += 1) {
    await user.click(screen.getByRole('button', { name: /^next$/i }))
  }
}

async function skipAll(user: ReturnType<typeof userEvent.setup>) {
  for (let step = 0; step < SETUP_SECTIONS.length; step += 1) {
    await user.click(screen.getByRole('button', { name: /^skip$/i }))
  }
}

describe('guided setup and dashboard', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('stores an explicitly cleared age as null and links the task back to it', async () => {
    const user = userEvent.setup()
    renderApp('/setup')

    await user.clear(screen.getByLabelText('Current age'))
    await advance(user, 5)
    await user.click(screen.getByRole('button', { name: /finish setup/i }))

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument()
    expect(storedSnapshot().profile.currentAge).toBeNull()
    expect(storedSnapshot().profile.lastReviewAt).toEqual(expect.any(String))

    await user.click(
      screen.getByRole('link', { name: /add current age/i }),
    )

    expect(
      await screen.findByRole('heading', { name: /guided setup/i }),
    ).toBeInTheDocument()
    expect(
      (screen.getByLabelText('Current age') as HTMLInputElement).value,
    ).toBe('')
  })

  it('blocks invalid ages and shows an error', async () => {
    const user = userEvent.setup()
    renderApp('/setup')

    const currentAge = screen.getByLabelText('Current age')
    await user.clear(currentAge)
    await user.type(currentAge, '17')

    expect(
      screen.getByText(/age must be between 18 and 99/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^skip$/i })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /^next$/i }))

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '1',
    )
    expect(
      screen.getByRole('group', { name: /^current age$/i }),
    ).toBeInTheDocument()

    await user.clear(currentAge)
    await user.type(currentAge, '18')
    await user.click(screen.getByRole('button', { name: /^next$/i }))

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '2',
    )

    const retirementAge = screen.getByLabelText('Retirement age')
    await user.clear(retirementAge)
    await user.type(retirementAge, '100')

    expect(
      screen.getByText(/age must be between 18 and 99/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^skip$/i })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: /^next$/i }))

    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '2',
    )
    expect(
      screen.getByRole('group', { name: /^retirement age$/i }),
    ).toBeInTheDocument()
  })

  it('persists skip-all and reopens setup with the defaults intact', async () => {
    const user = userEvent.setup()
    renderApp('/setup')

    await skipAll(user)
    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument()

    const firstSave = storedSnapshot()
    expect(firstSave.profile.lastReviewAt).toEqual(expect.any(String))

    await user.click(mainNav().getByRole('link', { name: /^setup$/i }))
    expect(
      screen.getByRole('heading', { name: /guided setup/i }),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Current age')).toHaveValue(25)
    expect(screen.getByLabelText('Retirement age')).toHaveValue(65)

    await skipAll(user)
    expect(storedSnapshot().profile.currentAge).toBe(25)
    expect(storedSnapshot().profile.retirementAge).toBe(65)
  })

  it('preserves the saved plan when every question is skipped', async () => {
    const seed = seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 32
      snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
      snapshot.budget.housing = 1200
      snapshot.savingsGoals = [
        {
          id: 'bike',
          name: 'New bike',
          targetAmount: 1000,
          currentSaved: 100,
          targetDate: null,
        },
      ]
      snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'bike']
      snapshot.accounts = [
        {
          id: 'checking',
          name: 'Checking',
          accountTypeId: 'cash',
          balance: 3000,
          annualRate: 0,
          taxOnWithdrawal: false,
        },
      ]
    })

    const user = userEvent.setup()
    renderApp('/setup')

    expect(screen.getByLabelText('Current age')).toHaveValue(32)
    await skipAll(user)

    const stored = storedSnapshot()
    expect(stored.profile.currentAge).toBe(32)
    expect(stored.profile.retirementAge).toBe(65)
    expect(stored.budget.housing).toBe(seed.budget.housing)
    expect(stored.savingsGoals).toEqual(seed.savingsGoals)
    expect(stored.accounts).toEqual(seed.accounts)
    expect(stored.profile.lastReviewAt).toEqual(expect.any(String))
  })

  it('adds several Savings Goals and Accounts before finishing', async () => {
    const user = userEvent.setup()
    renderApp('/setup')

    await advance(user, 3)

    await user.click(screen.getByRole('button', { name: /add savings goal/i }))
    await user.click(screen.getByRole('button', { name: /add savings goal/i }))
    const goalNames = screen.getAllByLabelText('Goal name')
    await user.type(goalNames[0], 'New bike')
    await user.type(goalNames[1], 'Trip')

    await advance(user, 1)
    await user.click(screen.getByRole('button', { name: /add account/i }))
    await user.click(screen.getByRole('button', { name: /add account/i }))
    const accountNames = screen.getAllByLabelText('Account name')
    await user.type(accountNames[0], 'Checking')
    await user.type(accountNames[1], 'Brokerage')

    await advance(user, 1)
    await user.click(screen.getByRole('button', { name: /finish setup/i }))

    const stored = storedSnapshot()
    expect(stored.savingsGoals.map((goal) => goal.name)).toEqual([
      'New bike',
      'Trip',
    ])
    expect(stored.accounts.map((account) => account.name)).toEqual([
      'Checking',
      'Brokerage',
    ])
    expect(stored.priorityOrder).toEqual([
      EMERGENCY_FUND_ID,
      stored.savingsGoals[0].id,
      stored.savingsGoals[1].id,
    ])
  })

  it('renders budget totals, keeps them across a refresh, and shows a zero state', () => {
    const first = seedSnapshot((snapshot) => {
      snapshot.budget = {
        housing: 1200,
        food: 400,
        transportation: 150,
        utilities: 200,
        insurance: 100,
        subscriptions: 50,
      }
    })
    const firstRender = renderApp('/dashboard')

    const heading = screen.getByRole('heading', { name: /budget donut/i })
    expect(heading).toBeInTheDocument()

    const card = heading.closest('[data-slot="card"]') as HTMLElement
    expect(within(card).getByLabelText('Housing')).toHaveValue(1200)
    expect(screen.getByText(/^\$2,100\/mo$/i)).toBeInTheDocument()

    firstRender.unmount()
    renderApp('/dashboard')

    const refreshedCard = screen
      .getByRole('heading', { name: /budget donut/i })
      .closest('[data-slot="card"]') as HTMLElement
    expect(within(refreshedCard).getByLabelText('Housing')).toHaveValue(1200)

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...first,
        budget: {
          housing: 0,
          food: 0,
          transportation: 0,
          utilities: 0,
          insurance: 0,
          subscriptions: 0,
        },
      }),
    )

    renderApp('/dashboard')
    expect(screen.getByText(/no monthly costs yet/i)).toBeInTheDocument()
  })

  it('labels each budget category with its percentage of the total', () => {
    seedSnapshot((snapshot) => {
      snapshot.budget = {
        housing: 1200,
        food: 400,
        transportation: 150,
        utilities: 200,
        insurance: 100,
        subscriptions: 50,
      }
    })
    renderApp('/dashboard')

    const card = screen
      .getByRole('heading', { name: /budget donut/i })
      .closest('[data-slot="card"]') as HTMLElement

    for (const [label, percent] of [
      ['Housing', '57%'],
      ['Food', '19%'],
      ['Transportation', '7%'],
      ['Utilities', '10%'],
      ['Insurance', '5%'],
      ['Subscriptions', '2%'],
    ] as const) {
      const input = within(card).getByLabelText(label)
      const row = input.parentElement as HTMLElement
      expect(within(row).getByText(percent)).toBeInTheDocument()
    }
  })

  it('edits a budget category on the dashboard and persists it', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1200
      snapshot.budget.food = 400
    })
    renderApp('/dashboard')

    const card = screen
      .getByRole('heading', { name: /budget donut/i })
      .closest('[data-slot="card"]') as HTMLElement
    const housing = within(card).getByLabelText('Housing')

    await user.clear(housing)
    await user.type(housing, '1500')

    expect(storedSnapshot().budget.housing).toBe(1500)
    expect(within(card).getByText(/^\$1,900\/mo$/i)).toBeInTheDocument()

    const row = housing.parentElement as HTMLElement
    expect(within(row).getByText('79%')).toBeInTheDocument()
  })

  it('restores the saved amount when a budget field is cleared', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1200
    })
    renderApp('/dashboard')

    const housing = screen.getByLabelText('Housing')
    await user.clear(housing)
    await user.tab()

    expect(housing).toHaveValue(1200)
    expect(storedSnapshot().budget.housing).toBe(1200)
  })

  it('shows task deep links that open the matching setup section', async () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = null
      snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
      snapshot.budget.housing = 1000
      snapshot.accounts = [
        {
          id: 'checking',
          name: 'Checking',
          accountTypeId: 'cash',
          balance: 1000,
          annualRate: 0,
          taxOnWithdrawal: false,
        },
        {
          id: 'brokerage',
          name: 'Brokerage',
          accountTypeId: 'brokerage',
          balance: 1000,
          annualRate: 0.07,
          taxOnWithdrawal: true,
        },
      ]
    })

    const user = userEvent.setup()
    renderApp('/dashboard')

    await user.click(screen.getByRole('link', { name: /add current age/i }))

    expect(
      await screen.findByRole('heading', { name: /guided setup/i }),
    ).toBeInTheDocument()
    expect(
      (screen.getByLabelText('Current age') as HTMLInputElement).value,
    ).toBe('')
  })

  it('opens the accounts and savings-goal sections from their tasks', async () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 25
      snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
      snapshot.budget.housing = 1000
      snapshot.accounts = [
        {
          id: 'checking',
          name: 'Checking',
          accountTypeId: 'cash',
          balance: 1000,
          annualRate: 0,
          taxOnWithdrawal: false,
        },
      ]
      snapshot.savingsGoals = [
        {
          id: 'bike',
          name: 'New bike',
          targetAmount: null,
          currentSaved: 0,
          targetDate: null,
        },
      ]
      snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'bike']
    })

    const user = userEvent.setup()
    const firstRender = renderApp('/dashboard')

    await user.click(
      screen.getByRole('link', { name: /add an investment account/i }),
    )

    expect(
      await screen.findByRole('group', { name: /^accounts$/i }),
    ).toBeInTheDocument()

    firstRender.unmount()
    renderApp('/dashboard')

    await user.click(
      screen.getByRole('link', { name: /complete the target for new bike/i }),
    )

    expect(
      await screen.findByRole('group', { name: /^savings goals$/i }),
    ).toBeInTheDocument()
  })

  it('shows the task and budget sections and a real short-term rating', () => {
    completeSeed()
    renderApp('/dashboard')

    for (const section of [
      'Short-term rating',
      'Long-term rating',
      'Tasks',
      'Budget donut',
    ]) {
      expect(screen.getByRole('heading', { name: section })).toBeInTheDocument()
    }

    expect(screen.queryByText(/^placeholder$/i)).not.toBeInTheDocument()
    expect(screen.getByText('2.5 months')).toBeInTheDocument()
  })
})
