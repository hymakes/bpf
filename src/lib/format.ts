const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatCurrency(amount: number): string {
  return currency.format(amount)
}

export function formatSignedCurrencyDelta(delta: number): string {
  if (delta > 0) {
    return `+${formatCurrency(delta)}`
  }
  return formatCurrency(delta)
}

export function formatMonthly(amount: number): string {
  return `${formatCurrency(amount)}/mo`
}

/** Coverage in months, e.g. "5.0 months". */
export function formatMonths(months: number): string {
  return `${months.toFixed(1)} months`
}

/** A whole percentage, e.g. "83%". */
export function formatPercent(percent: number): string {
  return `${Math.round(percent)}%`
}

/**
 * The snapshot stores annual rates as decimals (0.07); the form shows whole
 * percents (7). These helpers own that conversion so UI components never do
 * arithmetic.
 */
export function formatAnnualRatePercent(annualRate: number): string {
  return String(annualRate * 100)
}

export function parseAnnualRatePercent(input: string): number | null {
  const percent = Number(input)
  if (!Number.isFinite(percent)) {
    return null
  }
  return percent / 100
}
