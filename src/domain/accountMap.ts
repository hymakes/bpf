import { accountTypesById } from './accountTypes'
import { getMonthlyCosts } from './budget'
import type {
  Account,
  AccountTypeCategory,
  Income,
  Snapshot,
  Transfer,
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

function validateAccount(account: Account) {
  if (!account.name?.trim()) throw new Error('Account name is required')
  if (!accountTypesById.has(account.accountTypeId)) throw new Error('Unknown account type')
  if (!Number.isFinite(account.balance)) throw new Error('Invalid balance')
  if (!Number.isFinite(account.annualRate)) throw new Error('Invalid annual rate')
  if (typeof account.taxOnWithdrawal !== 'boolean') throw new Error('Invalid tax treatment')
}

function endpointExists(snapshot: Snapshot, endpoint: TransferEndpoint): boolean {
  if (endpoint.kind === 'income') return snapshot.incomes.some((i) => i.id === endpoint.id)
  if (endpoint.kind === 'account') return snapshot.accounts.some((a) => a.id === endpoint.id)
  return true
}

function sameEndpoint(a: TransferEndpoint, b: TransferEndpoint): boolean {
  return a.kind === b.kind && (a.kind !== 'costs' ? (a as { id: string }).id === (b as { id: string }).id : true)
}

export function addAccount(snapshot: Snapshot, account: Account): Snapshot {
  validateAccount(account)
  if (snapshot.accounts.some((a) => a.id === account.id)) throw new Error('Duplicate account id')
  return { ...snapshot, accounts: [...snapshot.accounts, account] }
}

export function updateAccount(snapshot: Snapshot, id: string, patch: Partial<Account>): Snapshot {
  const idx = snapshot.accounts.findIndex((a) => a.id === id)
  if (idx === -1) throw new Error('Account not found')
  const updated = { ...snapshot.accounts[idx], ...patch, id }
  validateAccount(updated)
  const accounts = [...snapshot.accounts]
  accounts[idx] = updated
  return { ...snapshot, accounts }
}

export function deleteAccount(snapshot: Snapshot, id: string): Snapshot {
  return {
    ...snapshot,
    accounts: snapshot.accounts.filter((a) => a.id !== id),
    transfers: snapshot.transfers.filter(
      (t) => !sameEndpoint(t.source, { kind: 'account', id }) && !sameEndpoint(t.destination, { kind: 'account', id }),
    ),
  }
}

export function addIncome(snapshot: Snapshot, income: Income): Snapshot {
  if (!income.name?.trim()) throw new Error('Income name is required')
  if (!Number.isFinite(income.monthlyAmount)) throw new Error('Invalid monthly amount')
  if (snapshot.incomes.some((i) => i.id === income.id)) throw new Error('Duplicate income id')
  return { ...snapshot, incomes: [...snapshot.incomes, income] }
}

export function updateIncome(snapshot: Snapshot, id: string, patch: Partial<Income>): Snapshot {
  const idx = snapshot.incomes.findIndex((i) => i.id === id)
  if (idx === -1) throw new Error('Income not found')
  const updated = { ...snapshot.incomes[idx], ...patch, id }
  if (!updated.name?.trim()) throw new Error('Income name is required')
  if (!Number.isFinite(updated.monthlyAmount)) throw new Error('Invalid monthly amount')
  const incomes = [...snapshot.incomes]
  incomes[idx] = updated
  return { ...snapshot, incomes }
}

export function deleteIncome(snapshot: Snapshot, id: string): Snapshot {
  return {
    ...snapshot,
    incomes: snapshot.incomes.filter((i) => i.id !== id),
    transfers: snapshot.transfers.filter(
      (t) => !sameEndpoint(t.source, { kind: 'income', id }) && !sameEndpoint(t.destination, { kind: 'income', id }),
    ),
  }
}

export function addTransfer(snapshot: Snapshot, transfer: Transfer): Snapshot {
  if (!Number.isFinite(transfer.monthlyAmount) || transfer.monthlyAmount <= 0) throw new Error('Transfer amount must be positive')
  if (sameEndpoint(transfer.source, transfer.destination)) throw new Error('Self-transfer not allowed')
  if (!endpointExists(snapshot, transfer.source)) throw new Error('Missing source endpoint')
  if (!endpointExists(snapshot, transfer.destination)) throw new Error('Missing destination endpoint')
  if (snapshot.transfers.some((t) => t.id === transfer.id)) throw new Error('Duplicate transfer id')
  return { ...snapshot, transfers: [...snapshot.transfers, transfer] }
}

export function updateTransfer(snapshot: Snapshot, id: string, patch: Partial<Transfer>): Snapshot {
  const idx = snapshot.transfers.findIndex((t) => t.id === id)
  if (idx === -1) throw new Error('Transfer not found')
  const updated = { ...snapshot.transfers[idx], ...patch, id: snapshot.transfers[idx].id }
  if (!Number.isFinite(updated.monthlyAmount) || updated.monthlyAmount <= 0) throw new Error('Transfer amount must be positive')
  if (sameEndpoint(updated.source, updated.destination)) throw new Error('Self-transfer not allowed')
  if (!endpointExists(snapshot, updated.source)) throw new Error('Missing source endpoint')
  if (!endpointExists(snapshot, updated.destination)) throw new Error('Missing destination endpoint')
  const transfers = [...snapshot.transfers]
  transfers[idx] = updated
  return { ...snapshot, transfers }
}

export function deleteTransfer(snapshot: Snapshot, id: string): Snapshot {
  return { ...snapshot, transfers: snapshot.transfers.filter((t) => t.id !== id) }
}

export interface IncomeOverAllocation {
  incomeId: string
  overage: number
}

export function getIncomeOverAllocationWarnings(snapshot: Snapshot): IncomeOverAllocation[] {
  return snapshot.incomes
    .map((income) => {
      const total = snapshot.transfers
        .filter((t) => t.source.kind === 'income' && t.source.id === income.id)
        .reduce((sum, t) => sum + t.monthlyAmount, 0)
      const overage = total - income.monthlyAmount
      if (overage > 0) return { incomeId: income.id, overage }
      return null
    })
    .filter((x): x is IncomeOverAllocation => x !== null)
}

// aliases
export const incomeOverAllocationWarnings = getIncomeOverAllocationWarnings
export const getIncomeCapWarnings = getIncomeOverAllocationWarnings
export const incomeCapWarnings = getIncomeOverAllocationWarnings
export const getOverAllocatedIncomes = getIncomeOverAllocationWarnings
