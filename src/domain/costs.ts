import { accountTypesById } from './accountTypes'
import { monthlyCosts } from './budget'
import type { Account, Snapshot } from './types'

export type CostsEdgeReason =
  | 'funded'
  | 'costs-excluded'
  | 'no-funder'
  | 'funder-not-cash'
  | 'funder-missing'

export interface CostsEdgeResolution {
  exists: boolean
  funder: Account | null
  amount: number
  reason: CostsEdgeReason
}

export { monthlyCosts }

function isCashAccount(account: Account): boolean {
  return accountTypesById.get(account.accountTypeId)?.category === 'cash'
}

/**
 * Every Account the user may choose to fund Monthly Costs. Investment
 * Accounts are deliberately excluded.
 */
export function eligibleCostsFunders(snapshot: Snapshot): Account[] {
  return snapshot.accounts.filter(isCashAccount)
}

/**
 * The Costs edge is derived, never stored. Resolving it from the snapshot on
 * every read keeps it in lockstep with the budget and the funder's Account
 * Type.
 */
export function resolveCostsEdge(snapshot: Snapshot): CostsEdgeResolution {
  const amount = monthlyCosts(snapshot.budget)

  if (!snapshot.costs.included) {
    return { exists: false, funder: null, amount, reason: 'costs-excluded' }
  }

  const fundingAccountId = snapshot.costs.fundingAccountId
  if (fundingAccountId === null) {
    return { exists: false, funder: null, amount, reason: 'no-funder' }
  }

  const funder =
    snapshot.accounts.find((account) => account.id === fundingAccountId) ?? null
  if (funder === null) {
    return { exists: false, funder: null, amount, reason: 'funder-missing' }
  }
  if (!isCashAccount(funder)) {
    return { exists: false, funder: null, amount, reason: 'funder-not-cash' }
  }

  return { exists: true, funder, amount, reason: 'funded' }
}

export function setCostsFundingAccount(
  snapshot: Snapshot,
  accountId: string | null,
): Snapshot {
  if (!snapshot.costs.included) {
    throw new Error('Restore the Costs node before choosing a funder')
  }

  if (accountId !== null) {
    const account = snapshot.accounts.find(
      (candidate) => candidate.id === accountId,
    )
    if (!account) {
      throw new Error('Costs Funding Account must be an existing Account')
    }
    if (!isCashAccount(account)) {
      throw new Error(
        'Costs Funding Account must be a cash or savings Account',
      )
    }
  }

  return {
    ...snapshot,
    costs: { ...snapshot.costs, fundingAccountId: accountId },
  }
}

export function deleteCostsNode(snapshot: Snapshot): Snapshot {
  if (!snapshot.costs.included) {
    return snapshot
  }

  return {
    ...snapshot,
    costs: {
      included: false,
      fundingAccountId: null,
      previousFundingAccountId: snapshot.costs.fundingAccountId,
    },
  }
}

export function restoreCostsNode(snapshot: Snapshot): Snapshot {
  if (snapshot.costs.included) {
    return snapshot
  }

  const previousId = snapshot.costs.previousFundingAccountId
  const previous = previousId
    ? (snapshot.accounts.find((account) => account.id === previousId) ?? null)
    : null
  const fundingAccountId = previous && isCashAccount(previous) ? previous.id : null

  return {
    ...snapshot,
    costs: {
      included: true,
      fundingAccountId,
      previousFundingAccountId: null,
    },
  }
}
