import { EMERGENCY_FUND_ID, SCHEMA_VERSION } from './constants'
import type { Profile, Snapshot } from './types'
import {
  isDateString,
  isFiniteNumber,
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveNumber,
  isRecord,
  type ValidationIssue,
  type ValidationResult,
} from './validation'

function add(issues: ValidationIssue[], path: string, message: string) {
  issues.push({ path, message })
}

function readString(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): string | undefined {
  const value = record[key]
  if (!isNonEmptyString(value)) {
    add(issues, path, 'must be a non-empty string')
    return undefined
  }
  return value
}

function readFiniteNumber(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[key]
  if (!isFiniteNumber(value)) {
    add(issues, path, 'must be a finite number')
    return undefined
  }
  return value
}

function readNonNegativeNumber(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[key]
  if (!isNonNegativeNumber(value)) {
    add(issues, path, 'must be a non-negative number')
    return undefined
  }
  return value
}

function readPositiveNumber(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[key]
  if (!isPositiveNumber(value)) {
    add(issues, path, 'must be a positive number')
    return undefined
  }
  return value
}

function readBoolean(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): boolean | undefined {
  const value = record[key]
  if (typeof value !== 'boolean') {
    add(issues, path, 'must be a boolean')
    return undefined
  }
  return value
}

function readInteger(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
): number | undefined {
  const value = record[key]
  if (!isFiniteNumber(value) || !Number.isInteger(value)) {
    add(issues, path, 'must be an integer')
    return undefined
  }
  return value
}

export const DEFAULT_CURRENT_AGE = 25
export const DEFAULT_RETIREMENT_AGE = 65

export function createEmptySnapshot(): Snapshot {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: {
      currentAge: DEFAULT_CURRENT_AGE,
      retirementAge: DEFAULT_RETIREMENT_AGE,
      inflationRate: 0.025,
      includeInflation: true,
      includeOngoingTransfers: false,
      withdrawalRate: 0.04,
      effectiveWithdrawalTaxRate: 0,
      emergencyTargetMonths: 3,
      retirementIncomeTarget: 0,
      lastReviewAt: null,
    },
    budget: {
      housing: 0,
      food: 0,
      transportation: 0,
      utilities: 0,
      insurance: 0,
      subscriptions: 0,
    },
    accounts: [],
    incomes: [],
    transfers: [],
    costs: {
      included: true,
      fundingAccountId: null,
      previousFundingAccountId: null,
    },
    savingsGoals: [],
    priorityOrder: [EMERGENCY_FUND_ID],
  }
}

export function updateProfile(
  snapshot: Snapshot,
  patch: Partial<Profile>,
): Snapshot {
  return {
    ...snapshot,
    profile: { ...snapshot.profile, ...patch },
  }
}

export function validateSnapshot(value: unknown): ValidationResult {
  const issues: ValidationIssue[] = []

  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [{ path: '$', message: 'snapshot must be an object' }],
    }
  }

  if (value.schemaVersion !== SCHEMA_VERSION) {
    add(issues, 'schemaVersion', `must be ${SCHEMA_VERSION}`)
  }

  validateProfile(value.profile, 'profile', issues)
  validateBudget(value.budget, 'budget', issues)
  const accountIds = validateAccounts(value.accounts, 'accounts', issues)
  const incomeIds = validateIncomes(value.incomes, 'incomes', issues)
  validateTransfers(
    value.transfers,
    'transfers',
    issues,
    accountIds,
    incomeIds,
  )
  validateCosts(value.costs, 'costs', issues, accountIds)
  const goalIds = validateSavingsGoals(
    value.savingsGoals,
    'savingsGoals',
    issues,
  )
  validatePriorityOrder(value.priorityOrder, 'priorityOrder', issues, goalIds)

  return issues.length > 0 ? { ok: false, issues } : { ok: true }
}

function validateProfile(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
) {
  if (!isRecord(value)) {
    add(issues, path, 'must be an object')
    return
  }

  if (value.currentAge !== null) {
    readInteger(value, 'currentAge', `${path}.currentAge`, issues)
  }
  readInteger(value, 'retirementAge', `${path}.retirementAge`, issues)
  readFiniteNumber(value, 'inflationRate', `${path}.inflationRate`, issues)
  readBoolean(value, 'includeInflation', `${path}.includeInflation`, issues)
  readBoolean(
    value,
    'includeOngoingTransfers',
    `${path}.includeOngoingTransfers`,
    issues,
  )
  readFiniteNumber(value, 'withdrawalRate', `${path}.withdrawalRate`, issues)
  readFiniteNumber(
    value,
    'effectiveWithdrawalTaxRate',
    `${path}.effectiveWithdrawalTaxRate`,
    issues,
  )
  readNonNegativeNumber(
    value,
    'emergencyTargetMonths',
    `${path}.emergencyTargetMonths`,
    issues,
  )
  readNonNegativeNumber(
    value,
    'retirementIncomeTarget',
    `${path}.retirementIncomeTarget`,
    issues,
  )

  if (value.lastReviewAt !== null && !isDateString(value.lastReviewAt)) {
    add(issues, `${path}.lastReviewAt`, 'must be an ISO date string or null')
  }
}

function validateBudget(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
) {
  if (!isRecord(value)) {
    add(issues, path, 'must be an object')
    return
  }

  for (const key of [
    'housing',
    'food',
    'transportation',
    'utilities',
    'insurance',
    'subscriptions',
  ]) {
    readNonNegativeNumber(value, key, `${path}.${key}`, issues)
  }
}

function validateAccounts(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): Set<string> {
  const ids = new Set<string>()

  if (!Array.isArray(value)) {
    add(issues, path, 'must be an array')
    return ids
  }

  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`
    if (!isRecord(item)) {
      add(issues, itemPath, 'must be an object')
      return
    }

    const id = readString(item, 'id', `${itemPath}.id`, issues)
    readString(item, 'name', `${itemPath}.name`, issues)
    readString(item, 'accountTypeId', `${itemPath}.accountTypeId`, issues)
    readFiniteNumber(item, 'balance', `${itemPath}.balance`, issues)
    readFiniteNumber(item, 'annualRate', `${itemPath}.annualRate`, issues)
    readBoolean(item, 'taxOnWithdrawal', `${itemPath}.taxOnWithdrawal`, issues)

    if (id) {
      if (ids.has(id)) {
        add(issues, `${itemPath}.id`, 'must be unique')
      }
      ids.add(id)
    }
  })

  return ids
}

function validateIncomes(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): Set<string> {
  const ids = new Set<string>()

  if (!Array.isArray(value)) {
    add(issues, path, 'must be an array')
    return ids
  }

  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`
    if (!isRecord(item)) {
      add(issues, itemPath, 'must be an object')
      return
    }

    const id = readString(item, 'id', `${itemPath}.id`, issues)
    readString(item, 'name', `${itemPath}.name`, issues)
    readNonNegativeNumber(
      item,
      'monthlyAmount',
      `${itemPath}.monthlyAmount`,
      issues,
    )

    if (id) {
      if (ids.has(id)) {
        add(issues, `${itemPath}.id`, 'must be unique')
      }
      ids.add(id)
    }
  })

  return ids
}

function validateTransfers(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  accountIds: Set<string>,
  incomeIds: Set<string>,
) {
  if (!Array.isArray(value)) {
    add(issues, path, 'must be an array')
    return
  }

  const ids = new Set<string>()

  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`
    if (!isRecord(item)) {
      add(issues, itemPath, 'must be an object')
      return
    }

    const id = readString(item, 'id', `${itemPath}.id`, issues)
    if (id) {
      if (ids.has(id)) {
        add(issues, `${itemPath}.id`, 'must be unique')
      }
      ids.add(id)
    }

    const source = readSource(item.source, `${itemPath}.source`, issues)
    const destination = readDestination(
      item.destination,
      `${itemPath}.destination`,
      issues,
    )
    readPositiveNumber(
      item,
      'monthlyAmount',
      `${itemPath}.monthlyAmount`,
      issues,
    )

    if (source?.kind === 'income' && !incomeIds.has(source.id)) {
      add(
        issues,
        `${itemPath}.source.id`,
        'must reference an existing Income',
      )
    }
    if (source?.kind === 'account' && !accountIds.has(source.id)) {
      add(
        issues,
        `${itemPath}.source.id`,
        'must reference an existing Account',
      )
    }
    if (destination && !accountIds.has(destination.id)) {
      add(
        issues,
        `${itemPath}.destination.id`,
        'must reference an existing Account',
      )
    }
    if (
      source?.kind === 'account' &&
      destination &&
      source.id === destination.id
    ) {
      add(
        issues,
        `${itemPath}.destination.id`,
        'must differ from the source Account',
      )
    }
  })
}

function readSource(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): { kind: 'income' | 'account'; id: string } | undefined {
  if (!isRecord(value)) {
    add(issues, path, 'must be an object')
    return undefined
  }
  if (value.kind !== 'income' && value.kind !== 'account') {
    add(issues, `${path}.kind`, "must be 'income' or 'account'")
    return undefined
  }
  const id = readString(value, 'id', `${path}.id`, issues)
  return id ? { kind: value.kind, id } : undefined
}

function readDestination(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): { kind: 'account'; id: string } | undefined {
  if (!isRecord(value)) {
    add(issues, path, 'must be an object')
    return undefined
  }
  if (value.kind !== 'account') {
    add(
      issues,
      `${path}.kind`,
      "must be 'account'; the Costs edge is derived and not stored",
    )
    return undefined
  }
  const id = readString(value, 'id', `${path}.id`, issues)
  return id ? { kind: 'account', id } : undefined
}

function validateCosts(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  accountIds: Set<string>,
) {
  if (!isRecord(value)) {
    add(issues, path, 'must be an object')
    return
  }

  readBoolean(value, 'included', `${path}.included`, issues)

  const fundingAccountId = readNullableAccountId(
    value,
    'fundingAccountId',
    `${path}.fundingAccountId`,
    issues,
    accountIds,
  )
  readNullableAccountId(
    value,
    'previousFundingAccountId',
    `${path}.previousFundingAccountId`,
    issues,
    accountIds,
  )

  if (value.included === false && fundingAccountId !== null) {
    add(
      issues,
      `${path}.fundingAccountId`,
      'must be null when the Costs node is not included',
    )
  }
}

function readNullableAccountId(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: ValidationIssue[],
  accountIds: Set<string>,
): string | null | undefined {
  const value = record[key]
  if (value === null) {
    return null
  }
  if (!isNonEmptyString(value)) {
    add(issues, path, 'must be an Account id or null')
    return undefined
  }
  if (!accountIds.has(value)) {
    add(issues, path, 'must reference an existing Account')
    return undefined
  }
  return value
}

function validateSavingsGoals(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
): Set<string> {
  const ids = new Set<string>()

  if (!Array.isArray(value)) {
    add(issues, path, 'must be an array')
    return ids
  }

  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`
    if (!isRecord(item)) {
      add(issues, itemPath, 'must be an object')
      return
    }

    const id = readString(item, 'id', `${itemPath}.id`, issues)
    readString(item, 'name', `${itemPath}.name`, issues)

    if (item.targetAmount !== null) {
      readNonNegativeNumber(
        item,
        'targetAmount',
        `${itemPath}.targetAmount`,
        issues,
      )
    }
    readNonNegativeNumber(
      item,
      'currentSaved',
      `${itemPath}.currentSaved`,
      issues,
    )

    if (item.targetDate !== null && !isDateString(item.targetDate)) {
      add(issues, `${itemPath}.targetDate`, 'must be a date string or null')
    }

    if (id) {
      if (ids.has(id)) {
        add(issues, `${itemPath}.id`, 'must be unique')
      }
      ids.add(id)
    }
  })

  return ids
}

function validatePriorityOrder(
  value: unknown,
  path: string,
  issues: ValidationIssue[],
  goalIds: Set<string>,
) {
  if (!Array.isArray(value)) {
    add(issues, path, 'must be an array')
    return
  }

  const seen = new Set<string>()

  value.forEach((item, index) => {
    const itemPath = `${path}[${index}]`
    if (!isNonEmptyString(item)) {
      add(issues, itemPath, 'must be a non-empty string')
      return
    }
    if (seen.has(item)) {
      add(issues, itemPath, 'must be unique')
      return
    }
    seen.add(item)

    if (item !== EMERGENCY_FUND_ID && !goalIds.has(item)) {
      add(issues, itemPath, 'must reference the Emergency Fund or a Savings Goal')
    }
  })

  if (!seen.has(EMERGENCY_FUND_ID)) {
    add(issues, path, 'must include the Emergency Fund')
  }

  for (const goalId of goalIds) {
    if (!seen.has(goalId)) {
      add(issues, path, `must include Savings Goal ${goalId}`)
    }
  }
}
