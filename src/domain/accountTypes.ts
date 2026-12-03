import rawAccountTypes from './accountTypes.json'
import type {
  Account,
  AccountTypeCategory,
  AccountTypeConfig,
  AccountTypeId,
} from './types'
import {
  isNonEmptyString,
  isRecord,
  type ValidationIssue,
} from './validation'

export const DEFAULT_ACCOUNT_TYPE_ID: AccountTypeId = 'cash'

const REQUIRED_ACCOUNT_TYPE_IDS = [
  'cash',
  'savings',
  '401k',
  'hsa',
  'brokerage',
  'roth-ira',
] as const

export type AccountTypesParseResult =
  | { ok: true; accountTypes: AccountTypeConfig[] }
  | { ok: false; issues: ValidationIssue[] }

function isCategory(value: unknown): value is AccountTypeCategory {
  return value === 'cash' || value === 'investment'
}

export function parseAccountTypes(value: unknown): AccountTypesParseResult {
  if (!Array.isArray(value)) {
    return {
      ok: false,
      issues: [{ path: '$', message: 'account-type config must be an array' }],
    }
  }

  const issues: ValidationIssue[] = []
  const parsed: AccountTypeConfig[] = []
  const seenIds = new Set<string>()

  value.forEach((item, index) => {
    const path = `[${index}]`
    if (!isRecord(item)) {
      issues.push({ path, message: 'must be an object' })
      return
    }

    const id = item.id
    const label = item.label
    const category = item.category
    const taxAdvantaged = item.taxAdvantaged
    const defaultTaxOnWithdrawal = item.defaultTaxOnWithdrawal

    if (!isNonEmptyString(id)) {
      issues.push({ path: `${path}.id`, message: 'must be a non-empty string' })
    } else if (seenIds.has(id)) {
      issues.push({ path: `${path}.id`, message: 'must be unique' })
    } else {
      seenIds.add(id)
    }

    if (!isNonEmptyString(label)) {
      issues.push({
        path: `${path}.label`,
        message: 'must be a non-empty string',
      })
    }
    if (!isCategory(category)) {
      issues.push({
        path: `${path}.category`,
        message: "must be 'cash' or 'investment'",
      })
    }
    if (typeof taxAdvantaged !== 'boolean') {
      issues.push({ path: `${path}.taxAdvantaged`, message: 'must be a boolean' })
    }
    if (typeof defaultTaxOnWithdrawal !== 'boolean') {
      issues.push({
        path: `${path}.defaultTaxOnWithdrawal`,
        message: 'must be a boolean',
      })
    }

    if (
      isNonEmptyString(id) &&
      isNonEmptyString(label) &&
      isCategory(category) &&
      typeof taxAdvantaged === 'boolean' &&
      typeof defaultTaxOnWithdrawal === 'boolean'
    ) {
      parsed.push({
        id,
        label,
        category,
        taxAdvantaged,
        defaultTaxOnWithdrawal,
      })
    }
  })

  for (const requiredId of REQUIRED_ACCOUNT_TYPE_IDS) {
    if (!seenIds.has(requiredId)) {
      issues.push({
        path: '$',
        message: `must include account type ${requiredId}`,
      })
    }
  }

  return issues.length > 0
    ? { ok: false, issues }
    : { ok: true, accountTypes: parsed }
}

function loadShippedAccountTypes(): AccountTypeConfig[] {
  const result = parseAccountTypes(rawAccountTypes)
  if (!result.ok) {
    const detail = result.issues
      .map((issue) => `${issue.path}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid account-type config: ${detail}`)
  }
  return result.accountTypes
}

export const accountTypes = loadShippedAccountTypes()

export const accountTypesById = new Map<AccountTypeId, AccountTypeConfig>(
  accountTypes.map((type) => [type.id, type]),
)

export function getAccountType(
  id: AccountTypeId,
): AccountTypeConfig | undefined {
  return accountTypesById.get(id)
}

/** Cash and savings Accounts fund short-term needs; investment Accounts don't. */
export function isCashAccount(account: Account): boolean {
  return accountTypesById.get(account.accountTypeId)?.category === 'cash'
}
