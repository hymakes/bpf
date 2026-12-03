import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { saveSnapshot } from '@/data/storage'
import { createEmptySnapshot } from '@/domain/snapshot'
import { LandingView } from '@/views/landing/LandingView'
import { landingContent } from '@/views/landing/landingContent'

const embedUrl = 'https://www.youtube.com/embed/abc123'

function renderApp(initialPath = '/') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  )
}

function renderLanding(videoTourUrl?: string | null) {
  return render(
    <MemoryRouter>
      <LandingView videoTourUrl={videoTourUrl} />
    </MemoryRouter>,
  )
}

describe('landing page', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders hero, feature, reason, and tour copy from the content module', () => {
    renderApp('/')

    expect(screen.getByText(landingContent.productName)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: landingContent.heroHeading }),
    ).toBeInTheDocument()
    expect(screen.getByText(landingContent.valueStatement)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toBeInTheDocument()

    expect(
      screen.getByRole('heading', { name: landingContent.featuresHeading }),
    ).toBeInTheDocument()
    for (const feature of landingContent.features) {
      expect(
        screen.getByRole('heading', { name: feature.title }),
      ).toBeInTheDocument()
      expect(screen.getByText(feature.body)).toBeInTheDocument()
    }

    expect(
      screen.getByRole('heading', { name: landingContent.reasonsHeading }),
    ).toBeInTheDocument()
    for (const reason of landingContent.reasons) {
      expect(
        screen.getByRole('heading', { name: reason.title }),
      ).toBeInTheDocument()
      expect(screen.getByText(reason.body)).toBeInTheDocument()
    }

    expect(
      screen.getByText(landingContent.tourComingSoonTitle),
    ).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('opens guided setup from the CTA when nothing is saved', async () => {
    const user = userEvent.setup()
    renderApp('/')

    await user.click(screen.getByRole('button', { name: /start planning/i }))

    expect(
      await screen.findByRole('heading', { name: /guided setup/i }),
    ).toBeInTheDocument()
  })

  it('opens the dashboard from the CTA when a valid snapshot exists', async () => {
    const user = userEvent.setup()
    saveSnapshot(createEmptySnapshot())
    renderApp('/')

    await user.click(screen.getByRole('button', { name: /start planning/i }))

    expect(
      await screen.findByRole('heading', { name: /^dashboard$/i }),
    ).toBeInTheDocument()
  })

  it('mounts the iframe only after the tour is clicked, with no autoplay', async () => {
    const user = userEvent.setup()
    renderLanding(`${embedUrl}?autoplay=1&start=10`)

    expect(screen.queryByTitle(landingContent.tourHeading)).not.toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()

    await user.click(
      screen.getByRole('button', {
        name: new RegExp(landingContent.tourButtonLabel, 'i'),
      }),
    )

    const iframe = screen.getByTitle(landingContent.tourHeading)
    expect(iframe).toBeInTheDocument()
    expect(iframe).toHaveAttribute('loading', 'lazy')
    expect(iframe.getAttribute('src')).toBe(`${embedUrl}?start=10`)
    expect(iframe.getAttribute('src')).not.toContain('autoplay')
  })

  it('keeps the coming-soon panel for an unexpected embed origin', () => {
    renderLanding('https://example.com/embed/abc')

    expect(
      screen.getByText(landingContent.tourComingSoonTitle),
    ).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('reaches the CTA and video control with the keyboard', async () => {
    const user = userEvent.setup()
    renderLanding(embedUrl)

    await user.tab()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toHaveFocus()

    await user.tab()
    expect(
      screen.getByRole('button', {
        name: new RegExp(landingContent.tourButtonLabel, 'i'),
      }),
    ).toHaveFocus()
  })

  it('renders with an empty store and no error', () => {
    renderApp('/')

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /start planning/i }),
    ).toBeInTheDocument()
  })
})
