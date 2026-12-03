import type { Budget, Snapshot } from './types'
import { isNonNegativeNumber } from './validation'

export const BUDGET_CATEGORIES = [
  { key: 'housing', label: 'Housing', color: 'var(--chart-1)' },
  { key: 'food', label: 'Food', color: 'var(--chart-2)' },
  {
    key: 'transportation',
    label: 'Transportation',
    color: 'var(--chart-3)',
  },
  { key: 'utilities', label: 'Utilities', color: 'var(--chart-4)' },
  { key: 'insurance', label: 'Insurance', color: 'var(--chart-5)' },
  {
    key: 'subscriptions',
    label: 'Subscriptions',
    color: 'var(--foreground)',
  },
] as const satisfies readonly {
  key: keyof Budget
  label: string
  color: string
}[]

export type BudgetCategoryKey = (typeof BUDGET_CATEGORIES)[number]['key']

export interface BudgetSlice {
  key: BudgetCategoryKey
  label: string
  value: number
  share: number
  percent: number
  color: string
}

export function monthlyCosts(budget: Budget): number {
  return BUDGET_CATEGORIES.reduce(
    (total, category) => total + budget[category.key],
    0,
  )
}

/** @deprecated Use `monthlyCosts`. */
export const getMonthlyCosts = monthlyCosts

export function getBudgetSlices(budget: Budget): BudgetSlice[] {
  const total = monthlyCosts(budget)

  return BUDGET_CATEGORIES.map((category) => {
    const share = total > 0 ? budget[category.key] / total : 0

    return {
      key: category.key,
      label: category.label,
      value: budget[category.key],
      share,
      percent: share * 100,
      color: category.color,
    }
  })
}

/**
 * Replace one or more budget category amounts. Invalid amounts throw so callers
 * never persist a negative or non-finite budget.
 */
export function updateBudget(
  snapshot: Snapshot,
  patch: Partial<Budget>,
): Snapshot {
  const budget = { ...snapshot.budget }

  for (const category of BUDGET_CATEGORIES) {
    const value = patch[category.key]
    if (value === undefined) {
      continue
    }
    if (!isNonNegativeNumber(value)) {
      throw new Error(`${category.label} must be zero or more`)
    }
    budget[category.key] = value
  }

  return { ...snapshot, budget }
}
