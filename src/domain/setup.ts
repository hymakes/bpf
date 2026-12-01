import { getAccountType } from './accountTypes'
import { createAccount } from './accounts'
import { EMERGENCY_FUND_ID } from './constants'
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

export function markSetupComplete(
  snapshot: Snapshot,
  completedAt: string,
): Snapshot {
  return {
    ...snapshot,
    profile: { ...snapshot.profile, lastReviewAt: completedAt },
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
  completedAt: string,
): Snapshot {
  const savingsGoals: SavingsGoal[] = answers.goals.map((goal) => ({
    id: goal.id,
    name: goal.name.trim(),
    targetAmount: goal.targetAmount,
    currentSaved: goal.currentSaved,
    targetDate: goal.targetDate,
  }))

  const next: Snapshot = {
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

  return markSetupComplete(next, completedAt)
}
