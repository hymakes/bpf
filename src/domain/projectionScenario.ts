import {
  accountFieldErrors,
  buildAccountMap,
  incomeFieldErrors,
  transferFieldErrors,
  type AccountMapModel,
  type FieldIssue,
} from './accountMap'
import { monthlyCosts, resolveCostsEdge } from './costs'
import {
  DEFAULT_PROJECTION_HORIZON_YEARS,
  MAX_PROJECTION_HORIZON_YEARS,
  MIN_PROJECTION_HORIZON_YEARS,
  isValidProjectionHorizon,
  nextCalendarMonth,
  type ProjectionInput,
  type ProjectionYearMonth,
} from './projection'
import type { Account, Income, Snapshot, Transfer } from './types'
import { isNonNegativeNumber } from './validation'

export interface ProjectionScenario {
  accountBalances: Record<string, number>
  accountAnnualRates: Record<string, number>
  incomeMonthlyAmounts: Record<string, number>
  transferMonthlyAmounts: Record<string, number>
  monthlyCosts: number | null
  horizonYears: number
}

export function createProjectionScenario(
  horizonYears: number = DEFAULT_PROJECTION_HORIZON_YEARS,
): ProjectionScenario {
  if (!isValidProjectionHorizon(horizonYears)) {
    throw new Error(
      `Projection horizon must be a whole number of years from ${MIN_PROJECTION_HORIZON_YEARS} to ${MAX_PROJECTION_HORIZON_YEARS}`,
    )
  }

  return {
    accountBalances: {},
    accountAnnualRates: {},
    incomeMonthlyAmounts: {},
    transferMonthlyAmounts: {},
    monthlyCosts: null,
    horizonYears,
  }
}

export function resetProjectionScenario(
  horizonYears: number = DEFAULT_PROJECTION_HORIZON_YEARS,
): ProjectionScenario {
  return createProjectionScenario(horizonYears)
}

function setOrDeleteOverride(
  record: Record<string, number>,
  id: string,
  nextValue: number,
  savedValue: number,
): Record<string, number> {
  const copy = { ...record }
  if (nextValue === savedValue) {
    delete copy[id]
  } else {
    copy[id] = nextValue
  }
  return copy
}

export function scenarioAccountFieldErrors(
  snapshot: Snapshot,
  accountId: string,
  patch: { balance: number; annualRate: number },
): FieldIssue[] {
  const existing = snapshot.accounts.find((account) => account.id === accountId)
  if (!existing) {
    return [{ field: 'id', message: 'Account does not exist' }]
  }

  return accountFieldErrors({
    ...existing,
    balance: patch.balance,
    annualRate: patch.annualRate,
  })
}

export function setScenarioAccountOverride(
  scenario: ProjectionScenario,
  snapshot: Snapshot,
  accountId: string,
  patch: { balance: number; annualRate: number },
): ProjectionScenario {
  const existing = snapshot.accounts.find((account) => account.id === accountId)
  if (!existing) {
    throw new Error('Account does not exist')
  }

  const issues = scenarioAccountFieldErrors(snapshot, accountId, patch)
  if (issues.length > 0) {
    throw new Error(issues[0].message)
  }

  return {
    ...scenario,
    accountBalances: setOrDeleteOverride(
      scenario.accountBalances,
      accountId,
      patch.balance,
      existing.balance,
    ),
    accountAnnualRates: setOrDeleteOverride(
      scenario.accountAnnualRates,
      accountId,
      patch.annualRate,
      existing.annualRate,
    ),
  }
}

export function scenarioIncomeFieldErrors(
  snapshot: Snapshot,
  incomeId: string,
  monthlyAmount: number,
): FieldIssue[] {
  const existing = snapshot.incomes.find((income) => income.id === incomeId)
  if (!existing) {
    return [{ field: 'id', message: 'Income does not exist' }]
  }

  return incomeFieldErrors({
    ...existing,
    monthlyAmount,
  })
}

export function setScenarioIncomeOverride(
  scenario: ProjectionScenario,
  snapshot: Snapshot,
  incomeId: string,
  monthlyAmount: number,
): ProjectionScenario {
  const existing = snapshot.incomes.find((income) => income.id === incomeId)
  if (!existing) {
    throw new Error('Income does not exist')
  }

  const issues = scenarioIncomeFieldErrors(snapshot, incomeId, monthlyAmount)
  if (issues.length > 0) {
    throw new Error(issues[0].message)
  }

  return {
    ...scenario,
    incomeMonthlyAmounts: setOrDeleteOverride(
      scenario.incomeMonthlyAmounts,
      incomeId,
      monthlyAmount,
      existing.monthlyAmount,
    ),
  }
}

export function scenarioTransferFieldErrors(
  snapshot: Snapshot,
  transferId: string,
  monthlyAmount: number,
): FieldIssue[] {
  const existing = snapshot.transfers.find(
    (transfer) => transfer.id === transferId,
  )
  if (!existing) {
    return [{ field: 'id', message: 'Transfer does not exist' }]
  }

  return transferFieldErrors(snapshot, {
    ...existing,
    monthlyAmount,
  })
}

export function setScenarioTransferOverride(
  scenario: ProjectionScenario,
  snapshot: Snapshot,
  transferId: string,
  monthlyAmount: number,
): ProjectionScenario {
  const existing = snapshot.transfers.find(
    (transfer) => transfer.id === transferId,
  )
  if (!existing) {
    throw new Error('Transfer does not exist')
  }

  const issues = scenarioTransferFieldErrors(
    snapshot,
    transferId,
    monthlyAmount,
  )
  if (issues.length > 0) {
    throw new Error(issues[0].message)
  }

  return {
    ...scenario,
    transferMonthlyAmounts: setOrDeleteOverride(
      scenario.transferMonthlyAmounts,
      transferId,
      monthlyAmount,
      existing.monthlyAmount,
    ),
  }
}

export function scenarioMonthlyCostsFieldErrors(
  monthlyAmount: number,
): FieldIssue[] {
  if (!isNonNegativeNumber(monthlyAmount)) {
    return [
      {
        field: 'monthlyCosts',
        message: 'Monthly Costs must be zero or more',
      },
    ]
  }
  return []
}

export function setScenarioMonthlyCostsOverride(
  scenario: ProjectionScenario,
  snapshot: Snapshot,
  monthlyAmount: number,
): ProjectionScenario {
  const issues = scenarioMonthlyCostsFieldErrors(monthlyAmount)
  if (issues.length > 0) {
    throw new Error(issues[0].message)
  }

  const savedMonthlyCosts = monthlyCosts(snapshot.budget)

  return {
    ...scenario,
    monthlyCosts:
      monthlyAmount === savedMonthlyCosts ? null : monthlyAmount,
  }
}

export function setScenarioHorizon(
  scenario: ProjectionScenario,
  horizonYears: number,
): ProjectionScenario {
  if (!isValidProjectionHorizon(horizonYears)) {
    throw new Error(
      `Projection horizon must be a whole number of years from ${MIN_PROJECTION_HORIZON_YEARS} to ${MAX_PROJECTION_HORIZON_YEARS}`,
    )
  }

  return {
    ...scenario,
    horizonYears,
  }
}

export function resolveScenarioAccount(
  account: Account,
  scenario: ProjectionScenario | null,
): Account {
  if (!scenario) {
    return account
  }
  return {
    ...account,
    balance: scenario.accountBalances[account.id] ?? account.balance,
    annualRate: scenario.accountAnnualRates[account.id] ?? account.annualRate,
  }
}

export function resolveScenarioIncome(
  income: Income,
  scenario: ProjectionScenario | null,
): Income {
  if (!scenario) {
    return income
  }
  return {
    ...income,
    monthlyAmount:
      scenario.incomeMonthlyAmounts[income.id] ?? income.monthlyAmount,
  }
}

export function resolveScenarioTransfer(
  transfer: Transfer,
  scenario: ProjectionScenario | null,
): Transfer {
  if (!scenario) {
    return transfer
  }
  return {
    ...transfer,
    monthlyAmount:
      scenario.transferMonthlyAmounts[transfer.id] ?? transfer.monthlyAmount,
  }
}

export function resolveScenarioMonthlyCosts(
  snapshot: Snapshot,
  scenario: ProjectionScenario | null,
): number {
  if (!scenario || scenario.monthlyCosts === null) {
    return monthlyCosts(snapshot.budget)
  }
  return scenario.monthlyCosts
}

export function scenarioDiffersFromSnapshot(
  scenario: ProjectionScenario,
  snapshot: Snapshot,
  baselineHorizonYears: number = DEFAULT_PROJECTION_HORIZON_YEARS,
): boolean {
  if (scenario.horizonYears !== baselineHorizonYears) {
    return true
  }

  const savedCosts = monthlyCosts(snapshot.budget)
  if (scenario.monthlyCosts !== null && scenario.monthlyCosts !== savedCosts) {
    return true
  }

  for (const account of snapshot.accounts) {
    const balance = scenario.accountBalances[account.id]
    if (balance !== undefined && balance !== account.balance) {
      return true
    }
    const annualRate = scenario.accountAnnualRates[account.id]
    if (annualRate !== undefined && annualRate !== account.annualRate) {
      return true
    }
  }

  for (const income of snapshot.incomes) {
    const amount = scenario.incomeMonthlyAmounts[income.id]
    if (amount !== undefined && amount !== income.monthlyAmount) {
      return true
    }
  }

  for (const transfer of snapshot.transfers) {
    const amount = scenario.transferMonthlyAmounts[transfer.id]
    if (amount !== undefined && amount !== transfer.monthlyAmount) {
      return true
    }
  }

  return false
}

export function buildProjectionInputFromScenario(
  snapshot: Snapshot,
  scenario: ProjectionScenario,
  today: Date = new Date(),
  startMonth: ProjectionYearMonth = nextCalendarMonth(today),
): ProjectionInput {
  const costsEdge = resolveCostsEdge(snapshot)
  const effectiveMonthlyCosts = resolveScenarioMonthlyCosts(snapshot, scenario)

  return {
    accounts: snapshot.accounts.map((account) => {
      const resolved = resolveScenarioAccount(account, scenario)
      return {
        id: resolved.id,
        name: resolved.name,
        startingBalance: resolved.balance,
        annualRate: resolved.annualRate,
      }
    }),
    incomes: snapshot.incomes.map((income) => {
      const resolved = resolveScenarioIncome(income, scenario)
      return {
        id: resolved.id,
        name: resolved.name,
        monthlyAmount: resolved.monthlyAmount,
      }
    }),
    transfers: snapshot.transfers.map((transfer) => {
      const resolved = resolveScenarioTransfer(transfer, scenario)
      return {
        id: resolved.id,
        source: resolved.source,
        destination: resolved.destination,
        monthlyAmount: resolved.monthlyAmount,
      }
    }),
    costs:
      costsEdge.exists && costsEdge.funder
        ? {
            funderAccountId: costsEdge.funder.id,
            monthlyAmount: effectiveMonthlyCosts,
          }
        : null,
    horizonYears: scenario.horizonYears,
    startMonth,
  }
}

export function buildAccountMapFromScenario(
  snapshot: Snapshot,
  scenario: ProjectionScenario,
): AccountMapModel {
  const effectiveMonthlyCosts = resolveScenarioMonthlyCosts(snapshot, scenario)
  const baseMap = buildAccountMap({
    ...snapshot,
    accounts: snapshot.accounts.map((account) =>
      resolveScenarioAccount(account, scenario),
    ),
    incomes: snapshot.incomes.map((income) =>
      resolveScenarioIncome(income, scenario),
    ),
    transfers: snapshot.transfers.map((transfer) =>
      resolveScenarioTransfer(transfer, scenario),
    ),
  })

  return {
    nodes: baseMap.nodes.map((node) =>
      node.kind === 'costs'
        ? { ...node, monthlyCosts: effectiveMonthlyCosts }
        : node,
    ),
    edges: baseMap.edges.map((edge) =>
      edge.id === 'costs-edge'
        ? { ...edge, monthlyAmount: effectiveMonthlyCosts }
        : edge,
    ),
  }
}
