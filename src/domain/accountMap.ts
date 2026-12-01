import { accountTypesById } from './accountTypes'
import { getMonthlyCosts } from './budget'
import type {
  AccountTypeCategory,
  Snapshot,
  TransferEndpoint,
} from './types'

export const COSTS_NODE_ID = 'costs'

export interface AccountMapIncomeNode {
  kind: 'income'
  id: string
  incomeId: string
  name: string
  monthlyAmount: number
}

export interface AccountMapAccountNode {
  kind: 'account'
  id: string
  accountId: string
  name: string
  accountTypeId: string
  accountTypeLabel: string
  category: AccountTypeCategory
  balance: number
}

export interface AccountMapCostsNode {
  kind: 'costs'
  id: typeof COSTS_NODE_ID
  monthlyCosts: number
}

export type AccountMapNode =
  | AccountMapIncomeNode
  | AccountMapAccountNode
  | AccountMapCostsNode

export interface AccountMapEdge {
  id: string
  source: string
  target: string
  monthlyAmount: number
  derived: boolean
}

export interface AccountMapModel {
  nodes: AccountMapNode[]
  edges: AccountMapEdge[]
}

function incomeNodeId(id: string): string {
  return `income:${id}`
}

function accountNodeId(id: string): string {
  return `account:${id}`
}

function endpointNodeId(
  endpoint: TransferEndpoint,
  costsIncluded: boolean,
): string | undefined {
  if (endpoint.kind === 'income') {
    return incomeNodeId(endpoint.id)
  }
  if (endpoint.kind === 'account') {
    return accountNodeId(endpoint.id)
  }
  return costsIncluded ? COSTS_NODE_ID : undefined
}

export function buildAccountMap(snapshot: Snapshot): AccountMapModel {
  const nodes: AccountMapNode[] = []

  for (const income of snapshot.incomes) {
    nodes.push({
      kind: 'income',
      id: incomeNodeId(income.id),
      incomeId: income.id,
      name: income.name,
      monthlyAmount: income.monthlyAmount,
    })
  }

  for (const account of snapshot.accounts) {
    const accountType = accountTypesById.get(account.accountTypeId)
    nodes.push({
      kind: 'account',
      id: accountNodeId(account.id),
      accountId: account.id,
      name: account.name,
      accountTypeId: account.accountTypeId,
      accountTypeLabel: accountType?.label ?? account.accountTypeId,
      category: accountType?.category ?? 'cash',
      balance: account.balance,
    })
  }

  const monthlyCosts = getMonthlyCosts(snapshot.budget)
  const costsNodeIncluded =
    snapshot.costs.included &&
    (snapshot.accounts.length > 0 ||
      snapshot.incomes.length > 0 ||
      monthlyCosts > 0)

  if (costsNodeIncluded) {
    nodes.push({
      kind: 'costs',
      id: COSTS_NODE_ID,
      monthlyCosts,
    })
  }

  const edges: AccountMapEdge[] = []

  for (const transfer of snapshot.transfers) {
    const source = endpointNodeId(transfer.source, costsNodeIncluded)
    const target = endpointNodeId(transfer.destination, costsNodeIncluded)
    if (!source || !target) {
      continue
    }

    edges.push({
      id: `transfer:${transfer.id}`,
      source,
      target,
      monthlyAmount: transfer.monthlyAmount,
      derived: false,
    })
  }

  if (costsNodeIncluded && snapshot.costs.fundingAccountId) {
    edges.push({
      id: 'costs-edge',
      source: accountNodeId(snapshot.costs.fundingAccountId),
      target: COSTS_NODE_ID,
      monthlyAmount: monthlyCosts,
      derived: true,
    })
  }

  return { nodes, edges }
}
