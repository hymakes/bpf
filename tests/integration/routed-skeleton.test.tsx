import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { SETUP_SECTIONS } from '@/app/setupForm'
import { STORAGE_KEY } from '@/data/storage'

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

async function skipAll(user: ReturnType<typeof userEvent.setup>) {
  for (let step = 0; step < SETUP_SECTIONS.length; step += 1) {
    await user.click(screen.getByRole('button', { name: /^skip$/i }))
  }
}

describe('routed walking skeleton', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('walks from landing through setup, the graph, and the planner', async () => {
    const user = userEvent.setup()
    const firstRender = renderApp('/')

    expect(
      screen.getByRole('heading', { name: /plan your money/i }),
    ).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /start planning/i }))

    expect(
      screen.getByRole('heading', { name: /guided setup/i }),
    ).toBeInTheDocument()

    await skipAll(user)

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument()

    const savedAfterSkip = window.localStorage.getItem(STORAGE_KEY)
    expect(savedAfterSkip).not.toBeNull()
    expect(JSON.parse(savedAfterSkip as string).profile.lastReviewAt).toEqual(
      expect.any(String),
    )

    await user.click(mainNav().getByRole('link', { name: /account map/i }))

    expect(
      screen.getByRole('heading', { name: /account map/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/no accounts yet/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /add account/i }))
    await user.type(screen.getByLabelText(/name/i), 'Checking')
    await user.clear(screen.getByLabelText(/balance/i))
    await user.type(screen.getByLabelText(/balance/i), '2500')
    await user.click(screen.getByRole('button', { name: /save account/i }))

    expect(await screen.findByText('Checking')).toBeInTheDocument()

    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('Checking')

    firstRender.unmount()
    renderApp('/map')

    expect(await screen.findByText('Checking')).toBeInTheDocument()

    await user.click(
      mainNav().getByRole('link', { name: /retirement planner/i }),
    )

    expect(
      screen.getByRole('heading', { name: /retirement planner/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/no retirement projection yet/i)).toBeInTheDocument()

    await user.click(
      screen.getByRole('link', { name: /back to account map/i }),
    )

    expect(
      screen.getByRole('heading', { name: /account map/i }),
    ).toBeInTheDocument()
  })

  it('opens the dashboard when a plan already exists', async () => {
    const user = userEvent.setup()
    const firstRender = renderApp('/')

    await user.click(screen.getByRole('button', { name: /start planning/i }))
    await skipAll(user)
    await screen.findByRole('heading', { name: /^dashboard$/i })

    firstRender.unmount()
    renderApp('/')

    await user.click(screen.getByRole('button', { name: /start planning/i }))

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument()
  })

  it('labels every dashboard placeholder as a placeholder', () => {
    renderApp('/dashboard')

    for (const section of [
      'Short-term rating',
      'Long-term rating',
      'Tasks',
      'Budget donut',
      'Cash reserve',
    ]) {
      expect(screen.getByRole('heading', { name: section })).toBeInTheDocument()
    }

    expect(screen.getAllByText(/^placeholder$/i)).toHaveLength(2)
  })
})
