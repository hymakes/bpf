import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { STORAGE_KEY, saveSnapshot } from '@/data/storage'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, Snapshot } from '@/domain/types'

function account(
  id: string,
  overrides: Partial<Account> = {},
): Account {
  return {
    id,
    name: id,
    accountTypeId: 'brokerage',
    balance: 1000,
    annualRate: 0,
    taxOnWithdrawal: false,
    ...overrides,
  }
}

function seedSnapshot(mutate: (snapshot: Snapshot) => void = () => {}) {
  const snapshot = createEmptySnapshot()
  snapshot.profile.lastReviewAt = '2026-01-20T12:00:00.000Z'
  mutate(snapshot)
  saveSnapshot(snapshot)
  return snapshot
}

function storedSnapshot(): Snapshot {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string) as Snapshot
}

function renderRetirement() {
  return render(
    <MemoryRouter initialEntries={['/retirement']}>
      <App />
    </MemoryRouter>,
  )
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <App />
    </MemoryRouter>,
  )
}

function inputValue(label: RegExp | string): string {
  return (screen.getByLabelText(label) as HTMLInputElement).value
}

describe('retirement planner', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('shows an empty state with a link to the account map when there are no Investment Accounts', () => {
    seedSnapshot((snapshot) => {
      snapshot.accounts = [
        account('checking', {
          accountTypeId: 'cash',
          balance: 5000,
        }),
      ]
    })

    renderRetirement()

    expect(
      screen.getByText(/no retirement projection yet/i),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /back to account map/i }),
    ).toHaveAttribute('href', '/map')
    expect(
      screen.queryByRole('heading', { name: /assumptions/i }),
    ).not.toBeInTheDocument()
  })

  it('defaults ages and rates, sums only Investment Accounts, and charts to age 100', () => {
    seedSnapshot((snapshot) => {
      snapshot.accounts = [
        account('checking', {
          accountTypeId: 'cash',
          balance: 5000,
        }),
        account('brokerage', { balance: 10000, annualRate: 0.07 }),
      ]
    })

    renderRetirement()

    expect(screen.getByLabelText('Current age')).toHaveValue(25)
    expect(screen.getByLabelText('Retirement age')).toHaveValue(65)
    expect(screen.getByLabelText(/inflation rate/i)).toHaveValue(2.5)
    expect(screen.getByLabelText(/withdrawal rate/i)).toHaveValue(4)
    expect(screen.getByLabelText(/effective withdrawal tax rate/i)).toHaveValue(
      0,
    )
    expect(
      screen.getByRole('switch', { name: /include inflation/i }),
    ).toBeChecked()
    expect(
      screen.getByRole('switch', { name: /include ongoing transfers/i }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('switch', { name: /include ongoing transfers/i }),
    ).toHaveAttribute('aria-disabled', 'true')

    expect(
      screen.getAllByText(/starting portfolio/i).length,
    ).toBeGreaterThan(0)
    expect(screen.getAllByText('$10,000').length).toBeGreaterThan(0)
    expect(screen.queryByText('$15,000')).not.toBeInTheDocument()
    expect(
      screen.getByText(/gross withdrawal \(age 65\)/i),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/withdrawal tax/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/net retirement income/i)).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: /portfolio projection/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: /projected portfolio value by age/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/at age 100/i)).toBeInTheDocument()
  })

  it('uses Monthly Costs × 12 as a live target and restores it after clearing', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.budget.housing = 1000
      snapshot.accounts = [account('brokerage', { balance: 10000 })]
    })

    const firstRender = renderRetirement()

    const target = screen.getByLabelText(/retirement income target/i)
    expect(inputValue(/retirement income target/i)).toBe('')
    expect(target).toHaveAttribute('placeholder', '12000')
    expect(
      screen.getByText(/using the live default from monthly costs: \$12,000\/yr/i),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/\$12,000\/yr/i).length).toBeGreaterThan(0)

    await user.clear(target)
    await user.type(target, '50000')

    expect(storedSnapshot().profile.retirementIncomeTarget).toBe(50000)
    expect(
      screen.getByText(/effective retirement income target/i),
    ).toHaveTextContent(/\$50,000\/yr/i)
    expect(
      screen.getByText(
        /saved target.*live default from monthly costs: \$12,000\/yr/i,
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByText(/live default from monthly costs: \$50,000\/yr/i),
    ).not.toBeInTheDocument()

    await user.clear(target)

    expect(storedSnapshot().profile.retirementIncomeTarget).toBe(0)
    expect(inputValue(/retirement income target/i)).toBe('')
    expect(target).toHaveAttribute('placeholder', '12000')
    expect(
      screen.getByText(/using the live default from monthly costs: \$12,000\/yr/i),
    ).toBeInTheDocument()

    firstRender.unmount()
    renderRetirement()

    expect(inputValue(/retirement income target/i)).toBe('')
    expect(screen.getByLabelText(/retirement income target/i)).toHaveAttribute(
      'placeholder',
      '12000',
    )
  })

  it('suppresses the projection for out-of-range ages and links a missing age to Setup', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [account('brokerage', { balance: 10000 })]
    })

    const firstRender = renderRetirement()

    const currentAge = screen.getByLabelText('Current age')
    await user.clear(currentAge)
    await user.type(currentAge, '17')

    expect(
      screen.getAllByText(/current age must be between 18 and 99/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.queryByRole('heading', { name: /portfolio projection/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /projection paused/i }),
    ).toBeInTheDocument()
    expect(storedSnapshot().profile.currentAge).toBeNull()
    expect(screen.queryByText('Not enough data')).not.toBeInTheDocument()

    await user.clear(currentAge)
    await user.type(currentAge, '25')
    expect(
      screen.getByRole('heading', { name: /portfolio projection/i }),
    ).toBeInTheDocument()

    const retirementAge = screen.getByLabelText('Retirement age')
    await user.clear(retirementAge)
    await user.type(retirementAge, '25')

    expect(
      screen.getAllByText(/retirement age must be at least 26/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.queryByRole('heading', { name: /portfolio projection/i }),
    ).not.toBeInTheDocument()
    expect(storedSnapshot().profile.retirementAge).toBe(65)

    await user.clear(retirementAge)
    await user.type(retirementAge, '101')

    expect(
      screen.getAllByText(/retirement age must be 100 or less/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.queryByRole('heading', { name: /portfolio projection/i }),
    ).not.toBeInTheDocument()
    expect(storedSnapshot().profile.retirementAge).toBe(65)

    firstRender.unmount()
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = null
      snapshot.accounts = [account('brokerage', { balance: 10000 })]
    })
    renderRetirement()

    expect(
      screen.getByRole('link', { name: /add your current age in setup/i }),
    ).toHaveAttribute('href', '/setup?section=current-age')
    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(screen.queryByText('On track')).not.toBeInTheDocument()
  })

  it('enables ongoing Transfers only when an eligible Transfer exists', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [
        account('checking', { accountTypeId: 'cash', balance: 1000 }),
        account('savings', { accountTypeId: 'savings', balance: 1000 }),
        account('brokerage', { balance: 10000 }),
      ]
      snapshot.transfers = [
        {
          id: 'cash-to-cash',
          source: { kind: 'account', id: 'checking' },
          destination: { kind: 'account', id: 'savings' },
          monthlyAmount: 100,
        },
      ]
    })

    const firstRender = renderRetirement()

    expect(
      screen.getByRole('switch', { name: /include ongoing transfers/i }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(
      screen.getByText(/add a transfer that touches an investment account/i),
    ).toBeInTheDocument()

    firstRender.unmount()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [
        account('checking', { accountTypeId: 'cash', balance: 1000 }),
        account('brokerage', { balance: 10000 }),
      ]
      snapshot.incomes = [
        { id: 'salary', name: 'Salary', monthlyAmount: 1000 },
      ]
      snapshot.transfers = [
        {
          id: 'income-to-investment',
          source: { kind: 'income', id: 'salary' },
          destination: { kind: 'account', id: 'brokerage' },
          monthlyAmount: 100,
        },
      ]
    })
    renderRetirement()

    const toggle = screen.getByRole('switch', {
      name: /include ongoing transfers/i,
    })
    expect(toggle).not.toHaveAttribute('aria-disabled', 'true')
    expect(
      screen.getByText(/1 eligible transfer apply monthly until retirement/i),
    ).toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toBeChecked()
    expect(storedSnapshot().profile.includeOngoingTransfers).toBe(true)
  })

  it('autosaves every planner input and persists them across a refresh', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [
        account('checking', { accountTypeId: 'cash', balance: 1000 }),
        account('brokerage', { balance: 10000 }),
      ]
      snapshot.incomes = [
        { id: 'salary', name: 'Salary', monthlyAmount: 1000 },
      ]
      snapshot.transfers = [
        {
          id: 'income-to-investment',
          source: { kind: 'income', id: 'salary' },
          destination: { kind: 'account', id: 'brokerage' },
          monthlyAmount: 100,
        },
      ]
    })
    const before = storedSnapshot()

    const firstRender = renderRetirement()
    expect(storedSnapshot()).toEqual(before)

    await user.clear(screen.getByLabelText('Current age'))
    await user.type(screen.getByLabelText('Current age'), '40')
    await user.clear(screen.getByLabelText('Retirement age'))
    await user.type(screen.getByLabelText('Retirement age'), '70')
    await user.clear(screen.getByLabelText(/inflation rate/i))
    await user.type(screen.getByLabelText(/inflation rate/i), '3')
    await user.clear(screen.getByLabelText(/withdrawal rate/i))
    await user.type(screen.getByLabelText(/withdrawal rate/i), '5')
    await user.clear(screen.getByLabelText(/effective withdrawal tax rate/i))
    await user.type(
      screen.getByLabelText(/effective withdrawal tax rate/i),
      '15',
    )
    await user.clear(screen.getByLabelText(/retirement income target/i))
    await user.type(
      screen.getByLabelText(/retirement income target/i),
      '30000',
    )
    await user.click(
      screen.getByRole('switch', { name: /include inflation/i }),
    )
    await user.click(
      screen.getByRole('switch', { name: /include ongoing transfers/i }),
    )

    const stored = storedSnapshot()
    expect(stored.profile).toMatchObject({
      currentAge: 40,
      retirementAge: 70,
      inflationRate: 0.03,
      withdrawalRate: 0.05,
      effectiveWithdrawalTaxRate: 0.15,
      retirementIncomeTarget: 30000,
      includeInflation: false,
      includeOngoingTransfers: true,
    })

    firstRender.unmount()
    renderRetirement()

    expect(screen.getByLabelText('Current age')).toHaveValue(40)
    expect(screen.getByLabelText('Retirement age')).toHaveValue(70)
    expect(screen.getByLabelText(/inflation rate/i)).toHaveValue(3)
    expect(screen.getByLabelText(/withdrawal rate/i)).toHaveValue(5)
    expect(screen.getByLabelText(/effective withdrawal tax rate/i)).toHaveValue(
      15,
    )
    expect(screen.getByLabelText(/retirement income target/i)).toHaveValue(
      30000,
    )
    expect(
      screen.getByRole('switch', { name: /include inflation/i }),
    ).not.toBeChecked()
    expect(
      screen.getByRole('switch', { name: /include ongoing transfers/i }),
    ).toBeChecked()
  })

  it('adds the dashboard task only while the effective target is zero', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [account('brokerage', { balance: 10000 })]
      snapshot.budget.housing = 1000
    })

    const firstRender = renderDashboard()
    expect(
      screen.queryByRole('link', {
        name: /add a retirement income target/i,
      }),
    ).not.toBeInTheDocument()

    firstRender.unmount()
    seedSnapshot((snapshot) => {
      snapshot.accounts = [account('brokerage', { balance: 10000 })]
    })
    renderDashboard()

    const task = screen.getByRole('link', {
      name: /add a retirement income target/i,
    })
    expect(task).toHaveAttribute('href', '/retirement')

    await user.click(task)
    expect(
      await screen.findByRole('heading', { name: /^retirement planner$/i }),
    ).toBeInTheDocument()
  })

  it('rates an on-track plan and shows the readiness age next to the rating', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 10000
      snapshot.profile.includeInflation = false
      snapshot.profile.withdrawalRate = 0.04
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    renderRetirement()

    const projection = screen
      .getByRole('heading', { name: /portfolio projection/i })
      .closest('[data-slot="card"]') as HTMLElement
    expect(within(projection).getByText('On track')).toBeInTheDocument()
    expect(
      within(projection).getByText(/retirement readiness/i),
    ).toBeInTheDocument()
    expect(
      within(projection).getAllByText('Ready at age 65').length,
    ).toBeGreaterThan(0)
    expect(
      within(projection).getByText('Able to retire at age 64'),
    ).toBeInTheDocument()
  })

  it('rates readiness one year after retirement as Needs attention', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 50000
      snapshot.profile.includeInflation = false
      snapshot.profile.withdrawalRate = 0.04
      snapshot.accounts = [account('brokerage', { balance: 1_000_000, annualRate: 0.1 })]
    })

    renderRetirement()

    expect(screen.getByText('Needs attention')).toBeInTheDocument()
    expect(
      screen.getAllByText('Ready at age 68').length,
    ).toBeGreaterThan(0)
  })

  it('rates a plan that never becomes ready as At risk', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 50000
      snapshot.profile.includeInflation = false
      snapshot.profile.withdrawalRate = 0.04
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    renderRetirement()

    expect(screen.getByText('At risk')).toBeInTheDocument()
    expect(screen.getByText('Not ready by age 100')).toBeInTheDocument()
  })

  it('rates a zero portfolio as At risk', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 10000
      snapshot.profile.includeInflation = false
      snapshot.accounts = [account('brokerage', { balance: 0 })]
    })

    renderRetirement()

    expect(screen.getByText('At risk')).toBeInTheDocument()
  })

  it('shows Not enough data with a deep link while still charting the projection when the target is missing', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.includeInflation = false
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    renderRetirement()

    expect(
      screen.getByRole('heading', { name: /portfolio projection/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(
      screen.getByRole('link', {
        name: /set your retirement income target/i,
      }),
    ).toHaveAttribute('href', '/retirement#retirement-income-target')
    expect(screen.queryByText('On track')).not.toBeInTheDocument()
  })

  it('shows Not enough data and a deep link when the retirement age is blank', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementIncomeTarget = 10000
      snapshot.profile.includeInflation = false
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    renderRetirement()

    await user.clear(screen.getByLabelText('Retirement age'))

    expect(
      screen.getByRole('heading', { name: /projection paused/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /add your retirement age in setup/i }),
    ).toHaveAttribute('href', '/setup?section=retirement-age')
  })

  it('uses the inflation-adjusted target when Include inflation is on', async () => {
    const user = userEvent.setup()
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 42000
      snapshot.profile.includeInflation = false
      snapshot.profile.inflationRate = 0.1
      snapshot.profile.withdrawalRate = 0.04
      snapshot.accounts = [account('brokerage', { balance: 1_000_000, annualRate: 0.1 })]
    })

    renderRetirement()

    expect(screen.getByText('On track')).toBeInTheDocument()

    await user.click(
      screen.getByRole('switch', { name: /include inflation/i }),
    )

    expect(screen.getByText('At risk')).toBeInTheDocument()
    expect(screen.getByText('Not ready by age 100')).toBeInTheDocument()
  })

  it('shows the same rating on the dashboard as in the planner', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 10000
      snapshot.profile.includeInflation = false
      snapshot.profile.withdrawalRate = 0.04
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    const plannerRender = renderRetirement()
    expect(screen.getByText('On track')).toBeInTheDocument()
    plannerRender.unmount()

    renderDashboard()

    expect(
      screen.getByRole('heading', { name: /long-term rating/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('On track')).toBeInTheDocument()
    expect(screen.getByText('Ready at age 65')).toBeInTheDocument()
  })

  it('names a missing effective target on the dashboard with a deep link', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.accounts = [account('brokerage', { balance: 1_000_000 })]
    })

    renderDashboard()

    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(
      screen.getByRole('link', {
        name: /set your retirement income target/i,
      }),
    ).toHaveAttribute('href', '/retirement#retirement-income-target')
  })

  it('names missing Investment Accounts on the dashboard with a deep link', () => {
    seedSnapshot((snapshot) => {
      snapshot.profile.currentAge = 64
      snapshot.profile.retirementAge = 65
      snapshot.profile.retirementIncomeTarget = 10000
      snapshot.accounts = [
        account('checking', { accountTypeId: 'cash', balance: 5000 }),
      ]
    })

    renderDashboard()

    expect(screen.getByText('Not enough data')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /add investment accounts in setup/i }),
    ).toHaveAttribute('href', '/setup?section=accounts')
  })
})
