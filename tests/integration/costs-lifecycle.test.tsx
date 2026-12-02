import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { STORAGE_KEY, saveSnapshot } from '@/data/storage'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function renderApp(initialPath = '/map') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  )
}

function storedSnapshot(): Snapshot {
  return JSON.parse(window.localStorage.getItem(STORAGE_KEY) as string)
}

function costsSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.budget = {
    housing: 1200,
    food: 300,
    transportation: 250,
    utilities: 150,
    insurance: 100,
    subscriptions: 50,
  }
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
      id: 'savings',
      name: 'Savings',
      accountTypeId: 'savings',
      balance: 8000,
      annualRate: 0,
      taxOnWithdrawal: false,
    },
    {
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  return snapshot
}

describe('Costs node lifecycle', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('funds Costs from exactly one cash Account and never offers investments', async () => {
    const user = userEvent.setup()
    saveSnapshot(costsSnapshot())
    renderApp()

    expect(
      await screen.findByText(/costs is unfunded/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/no funding account chosen/i)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /^costs$/i }))
    const sheet = await screen.findByRole('dialog')
    const funder = within(sheet).getByRole('combobox', {
      name: /costs funding account/i,
    })

    await user.click(funder)
    expect(
      await screen.findByRole('option', { name: /checking/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('option', { name: /savings/i })).toBeInTheDocument()
    expect(
      screen.queryByRole('option', { name: /retirement/i }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /savings/i }))

    await waitFor(() => {
      expect(storedSnapshot().costs).toEqual({
        included: true,
        fundingAccountId: 'savings',
        previousFundingAccountId: null,
      })
    })
    expect(
      within(sheet).queryByText(/costs is unfunded/i),
    ).not.toBeInTheDocument()
    expect(await screen.findByText(/paid from savings/i)).toBeInTheDocument()
    expect(
      screen.getAllByText(/\$2,050\/mo/).length,
    ).toBeGreaterThanOrEqual(2)
  })

  it('clears a deleted funder without auto-selecting another cash Account', async () => {
    const user = userEvent.setup()
    const snapshot = costsSnapshot()
    snapshot.costs.fundingAccountId = 'checking'
    saveSnapshot(snapshot)
    renderApp()

    expect(await screen.findByText(/paid from checking/i)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /^accounts$/i }))
    const sheet = screen.getByRole('dialog')
    await user.click(
      await within(sheet).findByRole('button', { name: /edit checking/i }),
    )
    await user.click(
      await within(sheet).findByRole('button', { name: /delete account/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete account$/i }),
    )

    await waitFor(() => {
      expect(storedSnapshot().costs).toEqual({
        included: true,
        fundingAccountId: null,
        previousFundingAccountId: null,
      })
    })
    expect(
      await screen.findByText(/costs is unfunded/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/paid from savings/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^dashboard$/i }))

    expect(
      await screen.findByText(/choose a costs funding account/i),
    ).toBeInTheDocument()
  })

  it('deletes, dismisses, restores, and keeps the dashboard task until restored', async () => {
    const user = userEvent.setup()
    const snapshot = costsSnapshot()
    snapshot.costs.fundingAccountId = 'checking'
    saveSnapshot(snapshot)
    const firstRender = renderApp()

    await user.click(screen.getByRole('tab', { name: /^costs$/i }))
    const sheet = screen.getByRole('dialog')
    await user.click(
      await within(sheet).findByRole('button', { name: /delete costs node/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete costs node$/i }),
    )

    await waitFor(() => {
      expect(storedSnapshot().costs).toEqual({
        included: false,
        fundingAccountId: null,
        previousFundingAccountId: 'checking',
      })
    })
    expect(screen.queryByText('Monthly Costs')).not.toBeInTheDocument()
    expect(
      (await screen.findAllByText(/costs node deleted/i)).length,
    ).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: /^dismiss$/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: /^dashboard$/i }))
    expect(
      await screen.findByText(/restore the costs node/i),
    ).toBeInTheDocument()

    firstRender.unmount()
    renderApp()

    await user.click(screen.getByRole('tab', { name: /^costs$/i }))
    const reloadedSheet = screen.getByRole('dialog')
    expect(
      within(reloadedSheet).getByText(/costs node deleted/i),
    ).toBeInTheDocument()
    await user.click(
      within(reloadedSheet).getByRole('button', {
        name: /restore costs node/i,
      }),
    )

    await waitFor(() => {
      expect(storedSnapshot().costs).toEqual({
        included: true,
        fundingAccountId: 'checking',
        previousFundingAccountId: null,
      })
    })
    expect(await screen.findByText(/paid from checking/i)).toBeInTheDocument()
    expect(
      screen.queryByText(/costs node deleted/i),
    ).not.toBeInTheDocument()
  })

  it('restores from the deleted warning without touching the budget', async () => {
    const snapshot = costsSnapshot()
    snapshot.costs = {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: 'savings',
    }
    saveSnapshot(snapshot)
    renderApp()

    expect(
      (await screen.findAllByText(/costs node deleted/i)).length,
    ).toBeGreaterThan(0)

    fireEvent.click(
      within(screen.getByRole('alert')).getByRole('button', {
        name: /restore costs node/i,
      }),
    )

    await waitFor(() => {
      expect(storedSnapshot().costs).toEqual({
        included: true,
        fundingAccountId: 'savings',
        previousFundingAccountId: null,
      })
    })
    expect(storedSnapshot().budget).toEqual(snapshot.budget)
    expect(await screen.findByText(/paid from savings/i)).toBeInTheDocument()
  })
})
