export interface LandingContentItem {
  title: string
  body: string
}

export interface LandingContent {
  productName: string
  eyebrow: string
  heroHeading: string
  valueStatement: string
  ctaLabel: string
  featuresHeading: string
  features: LandingContentItem[]
  reasonsHeading: string
  reasons: LandingContentItem[]
  tourHeading: string
  tourBadgeComingSoon: string
  tourBadgeClickToLoad: string
  tourComingSoonTitle: string
  tourComingSoonBody: string
  tourPosterTitle: string
  tourPosterBody: string
  tourButtonLabel: string
  /** Set one embed URL to enable the click-to-load tour. */
  videoTourUrl: string | null
}

/**
 * Draft marketing copy. Replace these strings without touching the layout.
 */
export const landingContent: LandingContent = {
  productName: 'Blueprint Personal Finance',
  eyebrow: 'Local-first planning',
  heroHeading: 'Plan your money like a blueprint',
  valueStatement:
    'See where your income goes, how your cash reserve covers the short term, and when your investments can carry retirement. Everything stays in this browser.',
  ctaLabel: 'Start planning',
  featuresHeading: 'What you can do',
  features: [
    {
      title: 'Map the flow',
      body: 'Income, accounts, and costs become one directed graph, so you can see the whole picture at a glance.',
    },
    {
      title: 'Cover the short term',
      body: 'Track an emergency target and savings goals against the cash you actually have available.',
    },
    {
      title: 'Look ahead',
      body: 'Project investment growth and a retirement drawdown with assumptions you can change.',
    },
  ],
  reasonsHeading: 'Why people use it',
  reasons: [
    {
      title: 'Your data stays yours',
      body: 'Your plan lives in this browser. There is no account, no tracking, and no third-party script.',
    },
    {
      title: 'Short and long term together',
      body: 'Cash reserve, savings goals, and retirement readiness share one snapshot instead of three spreadsheets.',
    },
    {
      title: 'A plan you can revisit',
      body: 'Change an assumption and watch every rating and projection update around it.',
    },
  ],
  tourHeading: 'Video tour',
  tourBadgeComingSoon: 'Coming soon',
  tourBadgeClickToLoad: 'Click to load',
  tourComingSoonTitle: 'Tour coming soon',
  tourComingSoonBody:
    'A guided walkthrough is on the way. Nothing loads automatically, and this page makes no external request until you press play.',
  tourPosterTitle: 'See Blueprint in motion',
  tourPosterBody: 'The tour loads only after you press play. It never autoplays.',
  tourButtonLabel: 'Watch the tour',
  videoTourUrl: null,
}
