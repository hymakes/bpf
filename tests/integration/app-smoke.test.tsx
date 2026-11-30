import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { STORAGE_KEY } from '@/data/storage'

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <App />
    </MemoryRouter>,
  )
}

describe('app shell', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders the Neobrutalism start planning button', () => {
    renderApp()

    expect(
      screen.getByRole('heading', { name: /plan your money/i }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toBeInTheDocument()
  })

  it('starts from an empty snapshot when nothing is saved', () => {
    renderApp()

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toBeInTheDocument()
  })

  it('shows a clear error and resets a malformed snapshot', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken')

    renderApp()

    expect(screen.getByRole('alert')).toHaveTextContent(/could not load/i)
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{broken')

    await userEvent.click(
      screen.getByRole('button', { name: /reset saved data/i }),
    )

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toBeInTheDocument()
  })

  it('names a newer schema version and keeps the saved value', () => {
    const raw = JSON.stringify({ schemaVersion: 2 })
    window.localStorage.setItem(STORAGE_KEY, raw)

    renderApp()

    expect(screen.getByRole('alert')).toHaveTextContent(/schema version 2/i)
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(raw)
  })
})
