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

function seedAccounts(): Snapshot {
  const snapshot = createEmptySnapshot()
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
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  saveSnapshot(snapshot)
  return snapshot
}

async function selectOption(
  user: ReturnType<typeof userEvent.setup>,
  combo: HTMLElement,
  option: RegExp,
) {
  let target: HTMLElement | null = null

  for (let attempt = 0; attempt < 3 && target === null; attempt += 1) {
    await user.click(combo)
    try {
      target = await waitFor(
        () => screen.getByRole('option', { name: option }),
        { timeout: 200 },
      )
    } catch {
      target = null
    }
  }

  return user.click(target ?? screen.getByRole('option', { name: option }))
}

describe('account map CRUD', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('creates, edits, and deletes an Account from the side panel', async () => {
    const user = userEvent.setup()
    const firstRender = renderApp()

    await user.click(screen.getByRole('button', { name: /add account/i }))
    const sheet = screen.getByRole('dialog')

    await user.clear(within(sheet).getByLabelText(/^name$/i))
    await user.type(within(sheet).getByLabelText(/^name$/i), ' ')
    await user.click(within(sheet).getByRole('button', { name: /save account/i }))
    expect(
      await within(sheet).findByRole('alert'),
    ).toHaveTextContent(/name/i)
    expect(storedSnapshot()).toBeNull()

    await user.clear(within(sheet).getByLabelText(/^name$/i))
    await user.type(within(sheet).getByLabelText(/^name$/i), 'Everyday')
    await user.clear(within(sheet).getByLabelText(/balance/i))
    await user.type(within(sheet).getByLabelText(/balance/i), '1500')
    await user.clear(within(sheet).getByLabelText(/annual rate/i))
    await user.type(within(sheet).getByLabelText(/annual rate/i), '2.5')
    await user.click(within(sheet).getByRole('button', { name: /save account/i }))

    expect(await screen.findByText('Everyday')).toBeInTheDocument()
    const stored = storedSnapshot()
    expect(stored.accounts).toEqual([
      {
        id: expect.any(String),
        name: 'Everyday',
        accountTypeId: 'cash',
        balance: 1500,
        annualRate: 0.025,
        taxOnWithdrawal: false,
      },
    ])

    fireEvent.click(screen.getByText('Everyday'))
    expect(
      await within(sheet).findByDisplayValue('Everyday'),
    ).toBeInTheDocument()

    await user.clear(within(sheet).getByLabelText(/^name$/i))
    await user.type(within(sheet).getByLabelText(/^name$/i), 'Spending')
    await user.click(within(sheet).getByRole('button', { name: /save account/i }))

    expect(await screen.findByText('Spending')).toBeInTheDocument()
    expect(storedSnapshot().accounts[0]).toMatchObject({ name: 'Spending' })

    fireEvent.click(screen.getByText('Spending'))
    await user.click(
      await within(sheet).findByRole('button', { name: /delete account/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete account$/i }),
    )

    expect(
      (await screen.findAllByText(/no accounts yet/i)).length,
    ).toBeGreaterThan(0)
    expect(storedSnapshot().accounts).toEqual([])

    firstRender.unmount()
    renderApp()
    expect(
      (await screen.findAllByText(/no accounts yet/i)).length,
    ).toBeGreaterThan(0)
  })

  it('creates, edits, and deletes Income with name and monthly amount only', async () => {
    const user = userEvent.setup()
    seedAccounts()
    renderApp()

    await user.click(screen.getByRole('tab', { name: /income/i }))
    const sheet = screen.getByRole('dialog')
    await user.type(within(sheet).getByLabelText(/^name$/i), 'Salary')
    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '5000')
    await user.click(within(sheet).getByRole('button', { name: /save income/i }))

    expect(await screen.findByText('Salary')).toBeInTheDocument()
    const stored = storedSnapshot()
    expect(stored.incomes).toEqual([
      { id: expect.any(String), name: 'Salary', monthlyAmount: 5000 },
    ])

    fireEvent.click(screen.getByText('Salary'))
    expect(
      await within(sheet).findByDisplayValue('5000'),
    ).toBeInTheDocument()
    expect(
      within(sheet).queryByLabelText(/balance|rate|tax/i),
    ).not.toBeInTheDocument()

    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '6000')
    await user.click(within(sheet).getByRole('button', { name: /save income/i }))

    expect(storedSnapshot().incomes[0].monthlyAmount).toBe(6000)

    fireEvent.click(screen.getByText('Salary'))
    await user.click(
      await within(sheet).findByRole('button', { name: /delete income/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete income$/i }),
    )

    expect(storedSnapshot().incomes).toEqual([])
    expect(screen.queryByText('Salary')).not.toBeInTheDocument()
  })

  it('creates Transfers, rejects invalid ones, and allows cycles', async () => {
    const user = userEvent.setup()
    const seeded = seedAccounts()
    const snapshot = structuredClone(seeded)
    snapshot.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 5000 }]
    saveSnapshot(snapshot)
    renderApp()

    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    const sheet = screen.getByRole('dialog')

    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /from/i }),
      /income: salary/i,
    )
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /to/i }),
      /retirement/i,
    )
    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '0')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))
    expect(
      await within(sheet).findByRole('alert'),
    ).toHaveTextContent(/positive/i)
    expect(storedSnapshot().transfers).toEqual([])

    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '1200')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))
    expect(await within(sheet).findByText(/\$1,200\/mo/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /new transfer/i }))
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /from/i }),
      /account: checking/i,
    )
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /to/i }),
      /account: retirement/i,
    )
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '300')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))

    await user.click(screen.getByRole('button', { name: /new transfer/i }))
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /from/i }),
      /account: retirement/i,
    )
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /to/i }),
      /account: checking/i,
    )
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '100')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))

    expect(storedSnapshot().transfers).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: /new transfer/i }))
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /from/i }),
      /account: checking/i,
    )
    await selectOption(
      user,
      within(sheet).getByRole('combobox', { name: /to/i }),
      /account: checking/i,
    )
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '50')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))
    expect(
      await within(sheet).findByRole('alert'),
    ).toHaveTextContent(/self-transfer/i)

    expect(storedSnapshot().transfers).toHaveLength(3)
  })

  it('edits a Transfer and re-renders the survivors after reload', async () => {
    const user = userEvent.setup()
    const seeded = seedAccounts()
    const snapshot = structuredClone(seeded)
    snapshot.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 5000 }]
    snapshot.transfers = [
      {
        id: 't1',
        source: { kind: 'income', id: 'salary' },
        destination: { kind: 'account', id: 'checking' },
        monthlyAmount: 1500,
      },
    ]
    saveSnapshot(snapshot)
    const firstRender = renderApp()

    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    const sheet = screen.getByRole('dialog')
    await user.click(
      await within(sheet).findByRole('button', { name: /edit income: salary/i }),
    )
    await user.clear(within(sheet).getByLabelText(/monthly amount/i))
    await user.type(within(sheet).getByLabelText(/monthly amount/i), '900')
    await user.click(within(sheet).getByRole('button', { name: /save transfer/i }))

    expect(storedSnapshot().transfers[0]).toMatchObject({ monthlyAmount: 900 })
    expect(await within(sheet).findByText(/\$900\/mo/)).toBeInTheDocument()

    firstRender.unmount()
    renderApp()

    expect(await screen.findByText('Checking')).toBeInTheDocument()
    expect(await screen.findByText('Salary')).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    const reloadedSheet = screen.getByRole('dialog')
    expect(
      await within(reloadedSheet).findByText(/\$900\/mo/),
    ).toBeInTheDocument()
  })

  it('warns when Income Transfers exceed the monthly amount', async () => {
    const user = userEvent.setup()
    const seeded = seedAccounts()
    const snapshot = structuredClone(seeded)
    snapshot.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 1000 }]
    snapshot.transfers = [
      {
        id: 't1',
        source: { kind: 'income', id: 'salary' },
        destination: { kind: 'account', id: 'checking' },
        monthlyAmount: 1600,
      },
    ]
    saveSnapshot(snapshot)
    renderApp()

    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    const sheet = screen.getByRole('dialog')

    expect(
      await within(sheet).findByText(/salary is over-allocated by \$600/i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByText('Salary'))
    expect(
      await within(sheet).findByRole('alert'),
    ).toHaveTextContent(/over-allocated by \$600/i)

    expect(screen.getByText(/over by \$600\/mo/i)).toBeInTheDocument()
    expect(storedSnapshot().transfers[0].monthlyAmount).toBe(1600)  })

  it('deleting a node removes its Transfers; deleting a Transfer keeps endpoints', async () => {
    const user = userEvent.setup()
    const seeded = seedAccounts()
    const snapshot = structuredClone(seeded)
    snapshot.incomes = [{ id: 'salary', name: 'Salary', monthlyAmount: 5000 }]
    snapshot.transfers = [
      {
        id: 't1',
        source: { kind: 'income', id: 'salary' },
        destination: { kind: 'account', id: 'checking' },
        monthlyAmount: 1500,
      },
      {
        id: 't2',
        source: { kind: 'account', id: 'checking' },
        destination: { kind: 'account', id: 'retirement' },
        monthlyAmount: 300,
      },
    ]
    saveSnapshot(snapshot)
    renderApp()

    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    const sheet = screen.getByRole('dialog')
    expect(await within(sheet).findByText(/\$1,500\/mo/)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /income/i }))
    fireEvent.click(screen.getByText('Salary'))
    await user.click(
      await screen.findByRole('button', { name: /delete income/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete income$/i }),
    )

    const afterIncomeDelete = storedSnapshot()
    expect(afterIncomeDelete.incomes).toEqual([])
    expect(afterIncomeDelete.transfers.map((t) => t.id)).toEqual(['t2'])

    await user.click(screen.getByRole('tab', { name: /transfers/i }))
    expect(within(sheet).queryByText(/\$1,500\/mo/)).not.toBeInTheDocument()

    await user.click(
      await within(sheet).findByRole('button', { name: /edit account: checking/i }),
    )
    await user.click(
      await within(sheet).findByRole('button', { name: /delete transfer/i }),
    )
    await user.click(
      await screen.findByRole('button', { name: /^delete transfer$/i }),
    )

    const afterTransferDelete = storedSnapshot()
    expect(afterTransferDelete.transfers).toEqual([])
    expect(afterTransferDelete.accounts).toHaveLength(2)
    expect(screen.getByText('Checking')).toBeInTheDocument()
    expect(screen.getByText('Retirement')).toBeInTheDocument()
  })
})
