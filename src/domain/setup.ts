import { getAccountType } from './accountTypes'
import { createAccount } from './accounts'
import { EMERGENCY_FUND_ID } from './constants'
import {
  DEFAULT_CURRENT_AGE,
  DEFAULT_RETIREMENT_AGE,
} from './snapshot'
import type {
  Account,
  AccountTypeId,
  Budget,
  SavingsGoal,
  Snapshot,
} from './types'

export interface SetupGoalAnswer {
  id: string
  name: string
  targetAmount: number | null
  currentSaved: number
  targetDate: string | null
}

export interface SetupAccountAnswer {
  id: string
  name: string
  accountTypeId: AccountTypeId
  balance: number
}

export interface SetupAnswers {
  currentAge: number | null
  retirementAge: number
  emergencyTargetMonths: number
  budget: Budget
  goals: SetupGoalAnswer[]
  accounts: SetupAccountAnswer[]
}

export const MIN_AGE = 18
export const MAX_AGE = 99

export function getAgeError(value: string): string | null {
  const text = value.trim()
  if (text.length === 0) {
    return null
  }

  const age = Number(text)
  if (!Number.isInteger(age)) {
    return `Age must be a whole number between ${MIN_AGE} and ${MAX_AGE}.`
  }

  if (age < MIN_AGE || age > MAX_AGE) {
    return `Age must be between ${MIN_AGE} and ${MAX_AGE}.`
  }

  return null
}

export function markSetupComplete(
  snapshot: Snapshot,
  completedAt: string,
): Snapshot {
  return {
    ...snapshot,
    profile: { ...snapshot.profile, lastReviewAt: completedAt },
  }
}

export function applyDefaultAges(snapshot: Snapshot): Snapshot {
  return {
    ...snapshot,
    profile: {
      ...snapshot.profile,
      currentAge: DEFAULT_CURRENT_AGE,
      retirementAge: DEFAULT_RETIREMENT_AGE,
    },
  }
}

export function syncPriorityOrder(
  priorityOrder: string[],
  goals: SavingsGoal[],
): string[] {
  const goalIds = new Set(goals.map((goal) => goal.id))
  const seen = new Set<string>()
  const ordered = priorityOrder.filter((id) => {
    if (seen.has(id)) {
      return false
    }
    if (id !== EMERGENCY_FUND_ID && !goalIds.has(id)) {
      return false
    }
    seen.add(id)
    return true
  })

  if (!seen.has(EMERGENCY_FUND_ID)) {
    ordered.unshift(EMERGENCY_FUND_ID)
    seen.add(EMERGENCY_FUND_ID)
  }

  for (const goal of goals) {
    if (!seen.has(goal.id)) {
      ordered.push(goal.id)
      seen.add(goal.id)
    }
  }

  return ordered
}

function buildAccounts(
  existingAccounts: Account[],
  answers: SetupAccountAnswer[],
): Account[] {
  const existingById = new Map(
    existingAccounts.map((account) => [account.id, account]),
  )

  return answers.map((answer) => {
    const existing = existingById.get(answer.id)
    if (!existing) {
      return createAccount({
        id: answer.id,
        name: answer.name.trim(),
        accountTypeId: answer.accountTypeId,
        balance: answer.balance,
      })
    }

    const accountTypeChanged =
      existing.accountTypeId !== answer.accountTypeId

    return {
      ...existing,
      name: answer.name.trim(),
      accountTypeId: answer.accountTypeId,
      balance: answer.balance,
      taxOnWithdrawal: accountTypeChanged
        ? (getAccountType(answer.accountTypeId)?.defaultTaxOnWithdrawal ??
          false)
        : existing.taxOnWithdrawal,
    }
  })
}

export function applySetupAnswers(
  snapshot: Snapshot,
  answers: SetupAnswers,
): Snapshot {
  const savingsGoals: SavingsGoal[] = answers.goals.map((goal) => ({
    id: goal.id,
    name: goal.name.trim(),
    targetAmount: goal.targetAmount,
    currentSaved: goal.currentSaved,
    targetDate: goal.targetDate,
  }))

  return {
    ...snapshot,
    profile: {
      ...snapshot.profile,
      currentAge: answers.currentAge,
      retirementAge: answers.retirementAge,
      emergencyTargetMonths: answers.emergencyTargetMonths,
    },
    budget: { ...answers.budget },
    accounts: buildAccounts(snapshot.accounts, answers.accounts),
    savingsGoals,
    priorityOrder: syncPriorityOrder(snapshot.priorityOrder, savingsGoals),
  }
}
