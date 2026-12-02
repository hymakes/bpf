import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import * as storage from '@/data/storage'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function seedSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.accounts = [
    {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0,
      taxOnWithdrawal: false,
    },
    {
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 10000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  snapshot.incomes = [
    { id: 'paycheck', name: 'Paycheck', monthlyAmount: 4000 },
  ]
  snapshot.transfers = [
    {
      id: 'paycheck-to-checking',
      source: { kind: 'income', id: 'paycheck' },
      destination: { kind: 'account', id: 'checking' },
      monthlyAmount: 2000,
    },
  ]
  snapshot.budget.housing = 1200
  snapshot.budget.food = 300
  snapshot.costs = {
    included: true,
    fundingAccountId: 'checking',
    previousFundingAccountId: null,
  }
  storage.saveSnapshot(snapshot)
  return snapshot
}

function storedSnapshot(): Snapshot {
  return JSON.parse(
    window.localStorage.getItem(storage.STORAGE_KEY) as string,
  ) as Snapshot
}

function renderMap() {
  return render(
    <MemoryRouter initialEntries={['/map']}>
      <App />
    </MemoryRouter>,
  )
}

describe('What-If Mode integration', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('edits scenario balances, rates, Income, Transfers, Monthly Costs, and horizon, shows saved values and deltas, and never mutates or saves the snapshot', async () => {
    const user = userEvent.setup()
    const initial = seedSnapshot()
    const before = structuredClone(initial)
    const saveSpy = vi.spyOn(storage, 'saveSnapshot')

    renderMap()

    await user.click(screen.getByRole('switch', { name: /what-if mode/i }))

    expect(
      screen.getByText(/saved data is unchanged/i),
    ).toBeInTheDocument()

    const sheet = screen.getByRole('dialog')

    // Select Checking account to edit in What-If Mode
    await user.click(
      within(sheet).getByRole('button', { name: /edit checking/i }),
    )

    // Fixed fields are disabled
    expect(within(sheet).getByLabelText(/^name$/i)).toBeDisabled()
    expect(
      within(sheet).getByRole('combobox', { name: /account type/i }),
    ).toHaveAttribute('data-disabled')

    // Current saved values are shown alongside the editable inputs
    expect(within(sheet).getByText(/saved:\s*\$2,500/i)).toBeInTheDocument()
    expect(within(sheet).getByText(/saved:\s*0%/i)).toBeInTheDocument()

    // Reject invalid balance override
    await user.clear(within(sheet).getByLabelText(/^balance$/i))
    await user.type(within(sheet).getByLabelText(/^balance$/i), '-100')
    await user.click(
      within(sheet).getByRole('button', { name: /apply to scenario/i }),
    )
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      /zero or more/i,
    )

    // Apply valid Account balance + rate override
    await user.clear(within(sheet).getByLabelText(/^balance$/i))
    await user.type(within(sheet).getByLabelText(/^balance$/i), '5000')
    await user.clear(within(sheet).getByLabelText(/annual rate/i))
    await user.type(within(sheet).getByLabelText(/annual rate/i), '2')
    await user.click(
      within(sheet).getByRole('button', { name: /apply to scenario/i }),
    )

    expect(
      screen.getByText(/scenario differs from saved values/i),
    ).toBeInTheDocument()

    // Override Income monthly amount; Name is disabled
    await user.click(within(sheet).getByRole('tab', { name: /income/i }))
    await user.click(
      within(sheet).getByRole('button', { name: /edit paycheck/i }),
    )
    expect(within(sheet).getByLabelText(/^name$/i)).toBeDisabled()
    expect(within(sheet).getByText(/saved:\s*\$4,000\/mo/i)).toBeInTheDocument()
    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '4500')
    await user.click(
      within(sheet).getByRole('button', { name: /apply to scenario/i }),
    )

    // Override Transfer monthly amount; endpoints are disabled
    await user.click(within(sheet).getByRole('tab', { name: /transfers/i }))
    await user.click(
      within(sheet).getByRole('button', {
        name: /edit income: paycheck/i,
      }),
    )
    expect(
      within(sheet).getByRole('combobox', { name: /^from$/i }),
    ).toHaveAttribute('data-disabled')
    expect(
      within(sheet).getByRole('combobox', { name: /^to$/i }),
    ).toHaveAttribute('data-disabled')
    expect(within(sheet).getByText(/saved:\s*\$2,000\/mo/i)).toBeInTheDocument()
    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '2300')
    await user.click(
      within(sheet).getByRole('button', { name: /apply to scenario/i }),
    )

    // Override Monthly Costs as a single total; funding Account is disabled
    await user.click(within(sheet).getByRole('tab', { name: /costs/i }))
    expect(within(sheet).getByText(/saved:\s*\$1,500\/mo/i)).toBeInTheDocument()
    expect(
      within(sheet).getByRole('combobox', { name: /costs funding account/i }),
    ).toHaveAttribute('data-disabled')
    await user.clear(within(sheet).getByLabelText(/monthly costs/i))
    await user.type(within(sheet).getByLabelText(/monthly costs/i), '1400')
    await user.click(
      within(sheet).getByRole('button', { name: /apply to scenario/i }),
    )

    // Change horizon to 1 year and run the projection
    const horizonInput = screen.getByLabelText(/horizon \(years\)/i)
    await user.clear(horizonInput)
    await user.type(horizonInput, '1')
    await user.click(screen.getByRole('button', { name: /run projection/i }))

    // Baseline Checking in 1 year: 2500 + 12*(2000 - 1500) = $8,500
    // Scenario Checking in 1 year: 5000 @2% + 12*(2300 - 1400) -> > $8,500
    // Node and table show Saved baseline + positive delta
    expect(
      (await screen.findAllByText(/saved:\s*\$8,500/i)).length,
    ).toBeGreaterThan(0)

    const table = screen.getByRole('region', { name: /monthly breakdown/i })
    expect(within(table).getAllByText(/saved:/i).length).toBeGreaterThan(0)

    // Reset restores all real values
    await user.click(screen.getByRole('button', { name: /reset scenario/i }))
    expect(
      screen.queryByText(/scenario differs from saved values/i),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText(/horizon \(years\)/i)).toHaveValue(10)

    // Leaving What-If Mode discards scenario state
    await user.click(screen.getByRole('switch', { name: /what-if mode/i }))
    expect(
      screen.queryByText(/saved data is unchanged/i),
    ).not.toBeInTheDocument()

    // Saved snapshot was never mutated or written
    expect(saveSpy).not.toHaveBeenCalled()
    expect(storedSnapshot()).toEqual(before)
  })
})
