import type { TransferEndpoint } from './types'

export const DEFAULT_PROJECTION_HORIZON_YEARS = 10
export const MIN_PROJECTION_HORIZON_YEARS = 1
export const MAX_PROJECTION_HORIZON_YEARS = 60

export interface ProjectionYearMonth {
  year: number
  /** Calendar month, 1 = January and 12 = December. */
  month: number
}

export interface ProjectionAccountInput {
  id: string
  name: string
  startingBalance: number
  annualRate: number
}

export interface ProjectionIncomeInput {
  id: string
  name: string
  monthlyAmount: number
}

export interface ProjectionTransferInput {
  id: string
  source: TransferEndpoint
  destination: TransferEndpoint
  monthlyAmount: number
}

export interface ProjectionCostsInput {
  funderAccountId: string
  monthlyAmount: number
}

/**
 * Normalized projection input. The engine never reads a Snapshot directly so
 * What-If scenarios can supply the same shape later.
 */
export interface ProjectionInput {
  accounts: ProjectionAccountInput[]
  incomes: ProjectionIncomeInput[]
  transfers: ProjectionTransferInput[]
  costs: ProjectionCostsInput | null
  horizonYears: number
  startMonth: ProjectionYearMonth
}

export interface ProjectionMonthRow {
  monthIndex: number
  year: number
  month: number
  startingBalance: number
  returnAmount: number
  transfersIn: number
  transfersOut: number
  endingBalance: number
}

export interface ProjectionAccountMonth extends ProjectionMonthRow {
  accountId: string
  accountName: string
}

export interface ProjectionResult {
  horizonYears: number
  /** Aggregate rows, one per projected month. */
  months: ProjectionMonthRow[]
  /** Per-Account rows, one per Account per projected month. */
  accountMonths: ProjectionAccountMonth[]
  endBalances: Record<string, number>
}

interface WorkingAccount extends ProjectionAccountInput {
  balance: number
  monthlyRate: number
  returnAmount: number
  transfersIn: number
  transfersOut: number
}

/** A Transfer with its endpoints resolved against the input Accounts. */
interface ResolvedTransfer {
  sourceAccountId: string | null
  destinationAccountId: string
  amount: number
}

function roundToDollars(value: number): number {
  const rounded = Math.round(value)
  return Object.is(rounded, -0) ? 0 : rounded
}

function calendarMonthAt(
  startMonth: ProjectionYearMonth,
  offset: number,
): ProjectionYearMonth {
  const index = startMonth.month - 1 + offset
  return {
    year: startMonth.year + Math.floor(index / 12),
    month: (index % 12) + 1,
  }
}

export function effectiveMonthlyRate(annualRate: number): number {
  return (1 + annualRate) ** (1 / 12) - 1
}

export function isValidProjectionHorizon(years: number): boolean {
  return (
    Number.isInteger(years) &&
    years >= MIN_PROJECTION_HORIZON_YEARS &&
    years <= MAX_PROJECTION_HORIZON_YEARS
  )
}

/** Reads the horizon field and returns null when it is not a valid horizon. */
export function parseProjectionHorizonYears(value: string): number | null {
  const years = Number(value)
  return isValidProjectionHorizon(years) ? years : null
}

function assertValidHorizon(years: number): void {
  if (!isValidProjectionHorizon(years)) {
    throw new Error(
      `Projection horizon must be a whole number of years from ${MIN_PROJECTION_HORIZON_YEARS} to ${MAX_PROJECTION_HORIZON_YEARS}`,
    )
  }
}

function assertValidAccount(account: ProjectionAccountInput): void {
  if (!Number.isFinite(account.annualRate) || account.annualRate <= -1) {
    throw new Error(
      `Account ${account.id} annual rate must be greater than -100%`,
    )
  }
  if (!Number.isFinite(account.startingBalance)) {
    throw new Error(`Account ${account.id} balance must be a finite number`)
  }
}

export function nextCalendarMonth(reference: Date): ProjectionYearMonth {
  const next = new Date(reference.getFullYear(), reference.getMonth() + 1, 1)
  return { year: next.getFullYear(), month: next.getMonth() + 1 }
}

function roundedTransferAmount(amount: number): number {
  if (!Number.isFinite(amount)) {
    return 0
  }
  return roundToDollars(amount)
}

/**
 * Resolves valid Transfers once, so each month applies the same deltas from
 * post-return balances. Invalid or missing endpoints are ignored defensively.
 */
function resolveTransfers(
  input: ProjectionInput,
  accountIds: Set<string>,
  incomeIds: Set<string>,
): ResolvedTransfer[] {
  const resolved: ResolvedTransfer[] = []

  for (const transfer of input.transfers) {
    const amount = roundedTransferAmount(transfer.monthlyAmount)
    if (amount <= 0) {
      continue
    }

    if (transfer.source.kind === 'costs') {
      continue
    }
    if (
      transfer.source.kind === 'account' &&
      !accountIds.has(transfer.source.id)
    ) {
      continue
    }
    if (
      transfer.source.kind === 'income' &&
      !incomeIds.has(transfer.source.id)
    ) {
      continue
    }
    if (
      transfer.destination.kind !== 'account' ||
      !accountIds.has(transfer.destination.id)
    ) {
      continue
    }

    resolved.push({
      sourceAccountId:
        transfer.source.kind === 'account' ? transfer.source.id : null,
      destinationAccountId: transfer.destination.id,
      amount,
    })
  }

  return resolved
}

export function runProjection(input: ProjectionInput): ProjectionResult {
  assertValidHorizon(input.horizonYears)

  for (const account of input.accounts) {
    assertValidAccount(account)
  }

  const accounts: WorkingAccount[] = input.accounts.map((account) => ({
    ...account,
    balance: roundToDollars(account.startingBalance),
    monthlyRate: effectiveMonthlyRate(account.annualRate),
    returnAmount: 0,
    transfersIn: 0,
    transfersOut: 0,
  }))
  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  )
  const accountIds = new Set(accountsById.keys())
  const incomeIds = new Set(input.incomes.map((income) => income.id))

  const transfers = resolveTransfers(input, accountIds, incomeIds)
  const costsAmount = input.costs
    ? roundedTransferAmount(input.costs.monthlyAmount)
    : 0
  const costsFunder =
    input.costs && costsAmount > 0
      ? (accountsById.get(input.costs.funderAccountId) ?? null)
      : null

  const months: ProjectionMonthRow[] = []
  const accountMonths: ProjectionAccountMonth[] = []
  const monthCount = input.horizonYears * 12

  for (let offset = 0; offset < monthCount; offset += 1) {
    const calendar = calendarMonthAt(input.startMonth, offset)
    const monthIndex = offset + 1

    for (const account of accounts) {
      account.returnAmount = roundToDollars(
        account.balance * account.monthlyRate,
      )
      account.transfersIn = 0
      account.transfersOut = 0
    }

    for (const transfer of transfers) {
      if (transfer.sourceAccountId !== null) {
        const source = accountsById.get(transfer.sourceAccountId)
        if (source) {
          source.transfersOut += transfer.amount
        }
      }
      const destination = accountsById.get(transfer.destinationAccountId)
      if (destination) {
        destination.transfersIn += transfer.amount
      }
    }

    if (costsFunder) {
      costsFunder.transfersOut += costsAmount
    }

    let aggregateStarting = 0
    let aggregateReturn = 0
    let aggregateIn = 0
    let aggregateOut = 0
    let aggregateEnding = 0

    for (const account of accounts) {
      const startingBalance = account.balance
      const endingBalance =
        startingBalance +
        account.returnAmount +
        account.transfersIn -
        account.transfersOut

      accountMonths.push({
        accountId: account.id,
        accountName: account.name,
        monthIndex,
        year: calendar.year,
        month: calendar.month,
        startingBalance,
        returnAmount: account.returnAmount,
        transfersIn: account.transfersIn,
        transfersOut: account.transfersOut,
        endingBalance,
      })

      account.balance = endingBalance
      aggregateStarting += startingBalance
      aggregateReturn += account.returnAmount
      aggregateIn += account.transfersIn
      aggregateOut += account.transfersOut
      aggregateEnding += endingBalance
    }

    months.push({
      monthIndex,
      year: calendar.year,
      month: calendar.month,
      startingBalance: aggregateStarting,
      returnAmount: aggregateReturn,
      transfersIn: aggregateIn,
      transfersOut: aggregateOut,
      endingBalance: aggregateEnding,
    })
  }

  const endBalances: Record<string, number> = {}
  for (const account of accounts) {
    endBalances[account.id] = account.balance
  }

  return {
    horizonYears: input.horizonYears,
    months,
    accountMonths,
    endBalances,
  }
}
