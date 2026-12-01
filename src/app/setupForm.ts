import { getAccountType, DEFAULT_ACCOUNT_TYPE_ID } from '@/domain/accountTypes'
import { BUDGET_CATEGORIES } from '@/domain/budget'
import type {
  SetupAccountAnswer,
  SetupAnswers,
  SetupGoalAnswer,
} from '@/domain/setup'
import type { Budget, Snapshot } from '@/domain/types'

export const SETUP_SECTIONS = [
  'currentAge',
  'retirementAge',
  'budget',
  'savingsGoals',
  'accounts',
  'review',
] as const

export type SetupSection = (typeof SETUP_SECTIONS)[number]
export type SetupSectionStatus = 'unanswered' | 'answered' | 'skipped'
export type SetupSectionStatuses = Record<SetupSection, SetupSectionStatus>

export function createEmptySetupStatuses(): SetupSectionStatuses {
  return {
    currentAge: 'unanswered',
    retirementAge: 'unanswered',
    budget: 'unanswered',
    savingsGoals: 'unanswered',
    accounts: 'unanswered',
    review: 'unanswered',
  }
}

export interface ReadSetupAnswersInput {
  formData: FormData
  statuses: SetupSectionStatuses
  currentAgeTouched: boolean
  baseSnapshot: Snapshot
  goalIds: string[]
  accountIds: string[]
}

function readText(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value.trim() : ''
}

function readNonNegativeNumber(
  formData: FormData,
  name: string,
  fallback: number,
): number {
  const text = readText(formData, name)
  if (text.length === 0) {
    return fallback
  }

  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? value : fallback
}

function readNullableNonNegativeNumber(
  formData: FormData,
  name: string,
): number | null {
  const text = readText(formData, name)
  if (text.length === 0) {
    return null
  }

  const value = Number(text)
  return Number.isFinite(value) && value >= 0 ? value : null
}

function readNullableDate(formData: FormData, name: string): string | null {
  const text = readText(formData, name)
  if (text.length === 0 || Number.isNaN(Date.parse(text))) {
    return null
  }
  return text
}

function readCurrentAge(input: ReadSetupAnswersInput): number | null {
  if (input.statuses.currentAge === 'skipped') {
    return input.baseSnapshot.profile.currentAge
  }

  const text = readText(input.formData, 'currentAge')
  if (text.length === 0) {
    return input.currentAgeTouched
      ? null
      : input.baseSnapshot.profile.currentAge
  }

  const value = Number(text)
  if (Number.isInteger(value) && value >= 0) {
    return value
  }

  return input.currentAgeTouched
    ? null
    : input.baseSnapshot.profile.currentAge
}

function readRetirementAge(input: ReadSetupAnswersInput): number {
  if (input.statuses.retirementAge === 'skipped') {
    return input.baseSnapshot.profile.retirementAge
  }

  const text = readText(input.formData, 'retirementAge')
  if (text.length === 0) {
    return input.baseSnapshot.profile.retirementAge
  }

  const value = Number(text)
  return Number.isInteger(value) && value >= 0
    ? value
    : input.baseSnapshot.profile.retirementAge
}

function readBudget(input: ReadSetupAnswersInput): Budget {
  const budget = { ...input.baseSnapshot.budget }
  if (input.statuses.budget === 'skipped') {
    return budget
  }

  for (const category of BUDGET_CATEGORIES) {
    budget[category.key] = readNonNegativeNumber(
      input.formData,
      `budget.${category.key}`,
      budget[category.key],
    )
  }

  return budget
}

function readGoals(input: ReadSetupAnswersInput): SetupGoalAnswer[] {
  if (input.statuses.savingsGoals === 'skipped') {
    return input.baseSnapshot.savingsGoals.map((goal) => ({ ...goal }))
  }

  const goals: SetupGoalAnswer[] = []
  for (const id of input.goalIds) {
    const name = readText(input.formData, `goal.${id}.name`)
    if (name.length === 0) {
      continue
    }

    goals.push({
      id,
      name,
      targetAmount: readNullableNonNegativeNumber(
        input.formData,
        `goal.${id}.targetAmount`,
      ),
      currentSaved: readNonNegativeNumber(
        input.formData,
        `goal.${id}.currentSaved`,
        0,
      ),
      targetDate: readNullableDate(input.formData, `goal.${id}.targetDate`),
    })
  }

  return goals
}

function readAccounts(input: ReadSetupAnswersInput): SetupAccountAnswer[] {
  if (input.statuses.accounts === 'skipped') {
    return input.baseSnapshot.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      accountTypeId: account.accountTypeId,
      balance: account.balance,
    }))
  }

  const accounts: SetupAccountAnswer[] = []
  for (const id of input.accountIds) {
    const name = readText(input.formData, `account.${id}.name`)
    if (name.length === 0) {
      continue
    }

    const existing = input.baseSnapshot.accounts.find(
      (account) => account.id === id,
    )
    const requestedTypeId = readText(
      input.formData,
      `account.${id}.accountTypeId`,
    )
    const accountTypeId = getAccountType(requestedTypeId)
      ? requestedTypeId
      : (existing?.accountTypeId ?? DEFAULT_ACCOUNT_TYPE_ID)

    accounts.push({
      id,
      name,
      accountTypeId,
      balance: readNonNegativeNumber(
        input.formData,
        `account.${id}.balance`,
        existing?.balance ?? 0,
      ),
    })
  }

  return accounts
}

export function readSetupAnswers(input: ReadSetupAnswersInput): SetupAnswers {
  return {
    currentAge: readCurrentAge(input),
    retirementAge: readRetirementAge(input),
    emergencyTargetMonths: readNonNegativeNumber(
      input.formData,
      'emergencyTargetMonths',
      input.baseSnapshot.profile.emergencyTargetMonths,
    ),
    budget: readBudget(input),
    goals: readGoals(input),
    accounts: readAccounts(input),
  }
}
