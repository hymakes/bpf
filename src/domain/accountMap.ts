import { accountTypesById } from './accountTypes'
import { resolveCostsEdge } from './costs'
import type {
  Account,
  AccountTypeCategory,
  Income,
  Snapshot,
  Transfer,
  TransferEndpoint,
} from './types'
import {
  isFiniteNumber,
  isNonEmptyString,
  isNonNegativeNumber,
  isPositiveNumber,
} from './validation'

export const COSTS_NODE_ID = 'costs'

export interface AccountMapIncomeNode {
  kind: 'income'
  id: string
  incomeId: string
  name: string
  monthlyAmount: number
  overage: number | null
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
  funded: boolean
  fundingAccountName: string | null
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
  transferId: string | null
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
  const overageByIncomeId = new Map(
    getIncomeOverAllocationWarnings(snapshot).map((warning) => [
      warning.incomeId,
      warning.overage,
    ]),
  )

  for (const income of snapshot.incomes) {
    nodes.push({
      kind: 'income',
      id: incomeNodeId(income.id),
      incomeId: income.id,
      name: income.name,
      monthlyAmount: income.monthlyAmount,
      overage: overageByIncomeId.get(income.id) ?? null,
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

  const costsEdge = resolveCostsEdge(snapshot)
  const costsNodeIncluded = snapshot.costs.included

  if (costsNodeIncluded) {
    nodes.push({
      kind: 'costs',
      id: COSTS_NODE_ID,
      monthlyCosts: costsEdge.amount,
      funded: costsEdge.exists,
      fundingAccountName: costsEdge.funder?.name ?? null,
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
      transferId: transfer.id,
    })
  }

  if (costsNodeIncluded && costsEdge.exists && costsEdge.funder) {
    edges.push({
      id: 'costs-edge',
      source: accountNodeId(costsEdge.funder.id),
      target: COSTS_NODE_ID,
      monthlyAmount: costsEdge.amount,
      derived: true,
      transferId: null,
    })
  }

  return { nodes, edges }
}

// --- Graph mutations -------------------------------------------------------

export interface FieldIssue {
  field: string
  message: string
}

export function accountFieldErrors(account: Account): FieldIssue[] {
  const issues: FieldIssue[] = []

  if (!isNonEmptyString(account.name)) {
    issues.push({
      field: 'name',
      message: 'Account name must not be empty',
    })
  }
  if (!accountTypesById.has(account.accountTypeId)) {
    issues.push({ field: 'accountTypeId', message: 'Unknown account type' })
  }
  if (!isFiniteNumber(account.balance) || account.balance < 0) {
    issues.push({
      field: 'balance',
      message: 'Account balance must be zero or more',
    })
  }
  if (!isFiniteNumber(account.annualRate) || account.annualRate < 0) {
    issues.push({
      field: 'annualRate',
      message: 'Account annual rate must be zero or more',
    })
  }
  if (typeof account.taxOnWithdrawal !== 'boolean') {
    issues.push({
      field: 'taxOnWithdrawal',
      message: 'Account withdrawal tax treatment must be a boolean',
    })
  }

  return issues
}

export function incomeFieldErrors(income: Income): FieldIssue[] {
  const issues: FieldIssue[] = []

  if (!isNonEmptyString(income.name)) {
    issues.push({ field: 'name', message: 'Income name must not be empty' })
  }
  if (!isNonNegativeNumber(income.monthlyAmount)) {
    issues.push({
      field: 'monthlyAmount',
      message: 'Income monthly amount must be zero or more',
    })
  }

  return issues
}

function sameEndpoint(a: TransferEndpoint, b: TransferEndpoint): boolean {
  if (a.kind !== b.kind) {
    return false
  }
  return a.kind === 'costs' || a.id === (b as { id: string }).id
}

function endpointExists(snapshot: Snapshot, endpoint: TransferEndpoint): boolean {
  if (endpoint.kind === 'income') {
    return snapshot.incomes.some((income) => income.id === endpoint.id)
  }
  if (endpoint.kind === 'account') {
    return snapshot.accounts.some((account) => account.id === endpoint.id)
  }
  return false
}

export function transferFieldErrors(
  snapshot: Snapshot,
  transfer: Transfer,
): FieldIssue[] {
  const issues: FieldIssue[] = []

  if (!isPositiveNumber(transfer.monthlyAmount)) {
    issues.push({
      field: 'monthlyAmount',
      message: 'Transfer monthly amount must be positive',
    })
  }
  if (transfer.destination.kind !== 'account') {
    issues.push({
      field: 'destination',
      message: 'Transfer destination must be an Account',
    })
  }
  if (
    transfer.source.kind !== 'income' &&
    transfer.source.kind !== 'account'
  ) {
    issues.push({
      field: 'source',
      message: 'Transfer source must be an Income or an Account',
    })
  } else if (!endpointExists(snapshot, transfer.source)) {
    issues.push({
      field: 'source',
      message: 'Transfer endpoint must reference an existing node',
    })
  }
  if (
    transfer.destination.kind === 'account' &&
    !endpointExists(snapshot, transfer.destination)
  ) {
    issues.push({
      field: 'destination',
      message: 'Transfer endpoint must reference an existing node',
    })
  }
  if (sameEndpoint(transfer.source, transfer.destination)) {
    issues.push({
      field: 'destination',
      message: 'Self-transfers are not allowed',
    })
  }

  return issues
}

function throwFirstIssue(issues: FieldIssue[]): void {
  if (issues.length > 0) {
    throw new Error(issues[0].message)
  }
}

function assertUniqueId(ids: string[], id: string, label: string): void {
  if (ids.includes(id)) {
    throw new Error(`Duplicate ${label} id`)
  }
}

export function addAccount(snapshot: Snapshot, account: Account): Snapshot {
  throwFirstIssue(accountFieldErrors(account))
  assertUniqueId(
    snapshot.accounts.map((existing) => existing.id),
    account.id,
    'Account',
  )
  return { ...snapshot, accounts: [...snapshot.accounts, account] }
}

export function updateAccount(
  snapshot: Snapshot,
  id: string,
  patch: Partial<Account>,
): Snapshot {
  const index = snapshot.accounts.findIndex((account) => account.id === id)
  if (index === -1) {
    throw new Error('Account not found')
  }
  const updated: Account = { ...snapshot.accounts[index], ...patch, id }
  throwFirstIssue(accountFieldErrors(updated))
  const accounts = [...snapshot.accounts]
  accounts[index] = updated
  return { ...snapshot, accounts }
}

export function deleteAccount(snapshot: Snapshot, id: string): Snapshot {
  const endpoint: TransferEndpoint = { kind: 'account', id }
  // Deleting the Costs Funding Account clears the funder and any remembered
  // funder. Another cash Account is never auto-selected.
  let costs = snapshot.costs
  if (costs.fundingAccountId === id) {
    costs = {
      ...costs,
      fundingAccountId: null,
      previousFundingAccountId: null,
    }
  } else if (costs.previousFundingAccountId === id) {
    costs = { ...costs, previousFundingAccountId: null }
  }

  return {
    ...snapshot,
    accounts: snapshot.accounts.filter((account) => account.id !== id),
    transfers: snapshot.transfers.filter(
      (transfer) =>
        !sameEndpoint(transfer.source, endpoint) &&
        !sameEndpoint(transfer.destination, endpoint),
    ),
    costs,
  }
}

export function addIncome(snapshot: Snapshot, income: Income): Snapshot {
  throwFirstIssue(incomeFieldErrors(income))
  assertUniqueId(
    snapshot.incomes.map((existing) => existing.id),
    income.id,
    'Income',
  )
  return { ...snapshot, incomes: [...snapshot.incomes, income] }
}

export function updateIncome(
  snapshot: Snapshot,
  id: string,
  patch: Partial<Income>,
): Snapshot {
  const index = snapshot.incomes.findIndex((income) => income.id === id)
  if (index === -1) {
    throw new Error('Income not found')
  }
  const updated: Income = { ...snapshot.incomes[index], ...patch, id }
  throwFirstIssue(incomeFieldErrors(updated))
  const incomes = [...snapshot.incomes]
  incomes[index] = updated
  return { ...snapshot, incomes }
}

export function deleteIncome(snapshot: Snapshot, id: string): Snapshot {
  const endpoint: TransferEndpoint = { kind: 'income', id }
  return {
    ...snapshot,
    incomes: snapshot.incomes.filter((income) => income.id !== id),
    transfers: snapshot.transfers.filter(
      (transfer) =>
        !sameEndpoint(transfer.source, endpoint) &&
        !sameEndpoint(transfer.destination, endpoint),
    ),
  }
}

export function addTransfer(snapshot: Snapshot, transfer: Transfer): Snapshot {
  throwFirstIssue(transferFieldErrors(snapshot, transfer))
  assertUniqueId(
    snapshot.transfers.map((existing) => existing.id),
    transfer.id,
    'Transfer',
  )
  return { ...snapshot, transfers: [...snapshot.transfers, transfer] }
}

export function updateTransfer(
  snapshot: Snapshot,
  id: string,
  patch: Partial<Transfer>,
): Snapshot {
  const index = snapshot.transfers.findIndex((transfer) => transfer.id === id)
  if (index === -1) {
    throw new Error('Transfer not found')
  }
  const original = snapshot.transfers[index]
  const updated: Transfer = { ...original, ...patch, id: original.id }
  throwFirstIssue(transferFieldErrors(snapshot, updated))
  const transfers = [...snapshot.transfers]
  transfers[index] = updated
  return { ...snapshot, transfers }
}

export function deleteTransfer(snapshot: Snapshot, id: string): Snapshot {
  return {
    ...snapshot,
    transfers: snapshot.transfers.filter((transfer) => transfer.id !== id),
  }
}

// --- Income over-allocation selector ----------------------------------------

export interface IncomeOverAllocation {
  incomeId: string
  overage: number
}

export function getIncomeOverage(
  snapshot: Snapshot,
  incomeId: string,
): number | null {
  const income = snapshot.incomes.find((candidate) => candidate.id === incomeId)
  if (!income) {
    return null
  }

  const outgoing = snapshot.transfers
    .filter(
      (transfer) =>
        transfer.source.kind === 'income' && transfer.source.id === income.id,
    )
    .reduce((total, transfer) => total + transfer.monthlyAmount, 0)
  const overage = outgoing - income.monthlyAmount

  return overage > 0 ? overage : null
}

export function getIncomeOverAllocationWarnings(
  snapshot: Snapshot,
): IncomeOverAllocation[] {
  return snapshot.incomes.flatMap((income) => {
    const overage = getIncomeOverage(snapshot, income.id)
    return overage === null ? [] : [{ incomeId: income.id, overage }]
  })
}
