import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ProjectionBreakdownTable } from '@/components/account-map/ProjectionBreakdownTable'
import { runProjection, type ProjectionInput } from '@/domain/projection'

function buildSampleResult(overrides: Partial<ProjectionInput> = {}) {
  return runProjection({
    accounts: [
      {
        id: 'checking',
        name: 'Checking',
        startingBalance: 500,
        annualRate: 0,
      },
      {
        id: 'retirement',
        name: 'Retirement',
        startingBalance: 10000,
        annualRate: 0.12,
      },
    ],
    incomes: [{ id: 'paycheck', name: 'Paycheck', monthlyAmount: 2000 }],
    transfers: [
      {
        id: 'checking-to-retirement',
        source: { kind: 'account', id: 'checking' },
        destination: { kind: 'account', id: 'retirement' },
        monthlyAmount: 400,
      },
    ],
    costs: { funderAccountId: 'checking', monthlyAmount: 300 },
    horizonYears: 2,
    startMonth: { year: 2026, month: 11 },
    ...overrides,
  })
}

describe('ProjectionBreakdownTable', () => {
  it('renders year groups with the current year labelled and Account rows collapsed by default', () => {
    const result = buildSampleResult()

    render(<ProjectionBreakdownTable result={result} currentYear={2026} />)

    const year2026 = screen.getByRole('button', {
      name: /^2026\s*current year$/i,
    })
    expect(within(year2026).getByText(/current year/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^2027$/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^2028$/i })).toBeInTheDocument()

    expect(screen.getByText('Nov 2026')).toBeInTheDocument()
    expect(screen.getByText('Oct 2028')).toBeInTheDocument()

    expect(screen.queryByText('Checking')).not.toBeInTheDocument()
    expect(screen.queryByText('Retirement')).not.toBeInTheDocument()
  })

  it('expands a month to reveal per-Account rows and collapses them again', async () => {
    const user = userEvent.setup()
    const result = buildSampleResult()

    render(<ProjectionBreakdownTable result={result} currentYear={2026} />)

    const novButton = screen.getByRole('button', { name: /nov 2026/i })
    expect(novButton).toHaveAttribute('aria-expanded', 'false')

    await user.click(novButton)

    expect(novButton).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('Checking')).toBeInTheDocument()
    expect(screen.getByText('Retirement')).toBeInTheDocument()

    await user.click(novButton)
    expect(novButton).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('Checking')).not.toBeInTheDocument()
  })

  it('toggles a month row via keyboard activation and collapses year sections', async () => {
    const user = userEvent.setup()
    const result = buildSampleResult()

    render(<ProjectionBreakdownTable result={result} currentYear={2026} />)

    const novButton = screen.getByRole('button', { name: /nov 2026/i })
    novButton.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Checking')).toBeInTheDocument()

    await user.keyboard(' ')
    expect(screen.queryByText('Checking')).not.toBeInTheDocument()

    const year2026Button = screen.getByRole('button', {
      name: /^2026\s*current year$/i,
    })
    await user.click(year2026Button)
    expect(screen.queryByText('Nov 2026')).not.toBeInTheDocument()
  })

  it('jumps to the selected year group', async () => {
    const user = userEvent.setup()
    const result = buildSampleResult()
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView

    render(<ProjectionBreakdownTable result={result} currentYear={2026} />)

    await user.click(screen.getByRole('combobox', { name: /jump to year/i }))
    await user.click(await screen.findByRole('option', { name: '2028' }))

    const jumpedIds = scrollIntoView.mock.instances.map(
      (element) => (element as HTMLElement).id,
    )
    expect(jumpedIds).toContain('projection-year-2028')
  })

  it('marks negative balances with negative formatting and styling', async () => {
    const user = userEvent.setup()
    const result = buildSampleResult()

    render(<ProjectionBreakdownTable result={result} currentYear={2026} />)

    await user.click(screen.getByRole('button', { name: /nov 2026/i }))

    const negativeCell = screen.getByText('-$200')
    expect(negativeCell).toHaveAttribute('data-negative', 'true')
  })

  it('resets expanded months when a new projection result arrives', async () => {
    const user = userEvent.setup()
    const first = buildSampleResult()
    const second = buildSampleResult({ horizonYears: 1 })

    const { rerender } = render(
      <ProjectionBreakdownTable result={first} currentYear={2026} />,
    )

    await user.click(screen.getByRole('button', { name: /nov 2026/i }))
    expect(screen.getByText('Checking')).toBeInTheDocument()

    rerender(<ProjectionBreakdownTable result={second} currentYear={2026} />)
    expect(screen.queryByText('Checking')).not.toBeInTheDocument()
  })
})
