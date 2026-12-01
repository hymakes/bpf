import { accountTypesById } from './accountTypes'
import { getMonthlyCosts } from './budget'
import type { Snapshot } from './types'

export const REVIEW_DUE_AFTER_DAYS = 30

const DAY_MS = 24 * 60 * 60 * 1000

export interface DerivedTask {
  id: string
  label: string
  href: string
}

export function isReviewDue(lastReviewAt: string | null, now: Date): boolean {
  if (lastReviewAt === null) {
    return true
  }

  const reviewedAt = Date.parse(lastReviewAt)
  if (Number.isNaN(reviewedAt)) {
    return true
  }

  return now.getTime() - reviewedAt >= REVIEW_DUE_AFTER_DAYS * DAY_MS
}

export function deriveTasks(snapshot: Snapshot, now: Date): DerivedTask[] {
  const tasks: DerivedTask[] = []
  const monthlyCosts = getMonthlyCosts(snapshot.budget)

  if (snapshot.profile.currentAge === null) {
    tasks.push({
      id: 'add-current-age',
      label: 'Add current age',
      href: '/setup?section=current-age',
    })
  }

  if (monthlyCosts === 0) {
    tasks.push({
      id: 'add-monthly-costs',
      label: 'Add monthly costs',
      href: '/setup?section=budget',
    })
  }

  const accountCategories = snapshot.accounts.map(
    (account) =>
      accountTypesById.get(account.accountTypeId)?.category ?? 'cash',
  )
  const hasInvestmentAccount = accountCategories.includes('investment')
  const hasCashAccount = accountCategories.includes('cash')

  if (!hasInvestmentAccount) {
    tasks.push({
      id: 'add-investment-account',
      label: 'Add an investment account',
      href: '/setup?section=accounts&kind=investment',
    })
  }

  if (monthlyCosts > 0 && !hasCashAccount) {
    tasks.push({
      id: 'add-cash-account',
      label: 'Add a cash or savings account',
      href: '/setup?section=accounts&kind=cash',
    })
  }

  for (const goal of snapshot.savingsGoals) {
    if (goal.targetAmount === null) {
      tasks.push({
        id: `complete-goal-${goal.id}`,
        label: `Complete the target for ${goal.name}`,
        href: `/setup?section=savings-goals&goal=${encodeURIComponent(goal.id)}`,
      })
    }
  }

  if (isReviewDue(snapshot.profile.lastReviewAt, now)) {
    tasks.push({
      id: 'review-plan',
      label: 'Review your plan',
      href: '/setup?section=review',
    })
  }

  return tasks
}
