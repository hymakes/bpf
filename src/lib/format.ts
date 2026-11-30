const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function formatCurrency(amount: number): string {
  return currency.format(amount)
}

export function formatMonthly(amount: number): string {
  return `${formatCurrency(amount)}/mo`
}
