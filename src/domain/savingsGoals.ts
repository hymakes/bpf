import { syncPriorityOrder } from './setup'
import {
  isDateString,
  isNonEmptyString,
  isNonNegativeNumber,
} from './validation'
import type { SavingsGoal, Snapshot } from './types'

export interface SavingsGoalFieldIssue {
  field: 'name' | 'targetAmount' | 'currentSaved' | 'targetDate'
  message: string
}

export function savingsGoalFieldErrors(
  goal: SavingsGoal,
): SavingsGoalFieldIssue[] {
  const issues: SavingsGoalFieldIssue[] = []

  if (!isNonEmptyString(goal.name)) {
    issues.push({ field: 'name', message: 'Goal name must not be empty' })
  }
  if (goal.targetAmount !== null && !isNonNegativeNumber(goal.targetAmount)) {
    issues.push({
      field: 'targetAmount',
      message: 'Target amount must be zero or more',
    })
  }
  if (!isNonNegativeNumber(goal.currentSaved)) {
    issues.push({
      field: 'currentSaved',
      message: 'Saved so far must be zero or more',
    })
  }
  if (goal.targetDate !== null && !isDateString(goal.targetDate)) {
    issues.push({
      field: 'targetDate',
      message: 'Target date must be a valid date',
    })
  }

  return issues
}

/**
 * Add a Savings Goal and append it to the bottom of the Priority Order. The
 * Emergency Fund sentinel is kept present.
 */
export function addSavingsGoal(
  snapshot: Snapshot,
  goal: SavingsGoal,
): Snapshot {
  const issue = savingsGoalFieldErrors(goal)[0]
  if (issue) {
    throw new Error(issue.message)
  }
  if (snapshot.savingsGoals.some((existing) => existing.id === goal.id)) {
    throw new Error('Duplicate Savings Goal id')
  }

  const savingsGoals = [...snapshot.savingsGoals, goal]

  return {
    ...snapshot,
    savingsGoals,
    priorityOrder: syncPriorityOrder(snapshot.priorityOrder, savingsGoals),
  }
}
