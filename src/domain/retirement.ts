import { accountTypesById } from './accountTypes'
import { monthlyCosts } from './budget'
import { effectiveMonthlyRate } from './projection'
import type { Account, Snapshot, Transfer, TransferEndpoint } from './types'

export const MIN_CURRENT_AGE = 18
export const MAX_CURRENT_AGE = 99
export const MAX_RETIREMENT_AGE = 100

const EPSILON = 1e-9

export interface RetirementAccountInput {
  id: string
  name: string
  startingBalance: number
  annualRate: number
  taxOnWithdrawal: boolean
}

export interface RetirementTransferInput {
  source: TransferEndpoint
  destination: TransferEndpoint
  monthlyAmount: number
}

/**
 * Normalized planner input. The math never reads a Snapshot directly so the
 * same engine can serve the planner, chart, and later readiness selectors.
 */
export interface RetirementPlanInput {
  accounts: RetirementAccountInput[]
  transfers: RetirementTransferInput[]
  currentAge: number | null
  retirementAge: number
  inflationRate: number
  includeInflation: boolean
  includeOngoingTransfers: boolean
  withdrawalRate: number
  effectiveWithdrawalTaxRate: number
  /** The effective target in today's dollars. */
  retirementIncomeTarget: number
}

export interface RetirementAccountYear {
  accountId: string
  accountName: string
  startingBalance: number
  grossWithdrawal: number
  tax: number
  netIncome: number
  endingBalance: number
}

export interface RetirementYear {
  age: number
  startingPortfolio: number
  grossWithdrawal: number
  tax: number
  netIncome: number
  endingPortfolio: number
  targetAtAge: number
  perAccount: RetirementAccountYear[]
}

export interface RetirementProjection {
  startingPortfolio: number
  currentAge: number
  retirementAge: number
  /** The effective target in today's dollars. */
  retirementIncomeTarget: number
  years: RetirementYear[]
}

export interface RetirementAgeValidation {
  valid: boolean
  currentAge: string | null
  retirementAge: string | null
}

export type RetirementMissingInputId =
  | 'current-age'
  | 'retirement-age'
  | 'retirement-income-target'
  | 'accounts'

export interface RetirementMissingInput {
  id: RetirementMissingInputId
  label: string
  href: string
}

export interface RetirementReadinessInputs {
  currentAge: number | null
  retirementAge: number | null
  effectiveTarget: number
  investmentAccountCount: number
}

export interface ReadinessYear {
  age: number
  netIncome: number
  targetAtAge: number
}

export interface PortfolioThresholdYear {
  age: number
  startingPortfolio: number
  targetAtAge: number
}

export type LongTermRatingValue = 'on-track' | 'needs-attention' | 'at-risk'

export type LongTermRatingResult =
  | { kind: 'not-enough-data'; missingInputs: RetirementMissingInput[] }
  | {
      kind: 'rated'
      rating: LongTermRatingValue
      readiness: number | null
    }

interface WorkingAccount extends RetirementAccountInput {
  balance: number
  monthlyRate: number
}

function isInvestmentAccount(account: Account): boolean {
  return accountTypesById.get(account.accountTypeId)?.category === 'investment'
}

export function investmentAccounts(snapshot: Snapshot): Account[] {
  return snapshot.accounts.filter(isInvestmentAccount)
}

export function startingPortfolio(snapshot: Snapshot): number {
  return investmentAccounts(snapshot).reduce(
    (total, account) => total + account.balance,
    0,
  )
}

/**
 * The live default in today's dollars: Monthly Costs × 12 when Monthly Costs
 * exist. This is used while the saved Retirement Income Target is zero.
 */
export function liveRetirementIncomeTarget(snapshot: Snapshot): number {
  const costs = monthlyCosts(snapshot.budget)
  return costs > 0 ? costs * 12 : 0
}

export function effectiveRetirementIncomeTarget(snapshot: Snapshot): number {
  const saved = snapshot.profile.retirementIncomeTarget
  return saved > 0 ? saved : liveRetirementIncomeTarget(snapshot)
}

export const RETIREMENT_MISSING_INPUTS: Record<
  RetirementMissingInputId,
  Omit<RetirementMissingInput, 'id'>
> = {
  'current-age': {
    label: 'Add your current age in Setup',
    href: '/setup?section=current-age',
  },
  'retirement-age': {
    label: 'Add your retirement age in Setup',
    href: '/setup?section=retirement-age',
  },
  'retirement-income-target': {
    label: 'Set your Retirement Income Target',
    href: '/retirement#retirement-income-target',
  },
  accounts: {
    label: 'Add Investment Accounts in Setup',
    href: '/setup?section=accounts',
  },
}

function missingInput(id: RetirementMissingInputId): RetirementMissingInput {
  return { id, ...RETIREMENT_MISSING_INPUTS[id] }
}

/**
 * The inputs that must be present before readiness and the Long-Term Rating can
 * be calculated. A zero balance is data, not a missing Investment Account.
 */
export function missingRetirementInputs(
  input: RetirementReadinessInputs,
): RetirementMissingInput[] {
  const missing: RetirementMissingInput[] = []

  if (input.currentAge === null) {
    missing.push(missingInput('current-age'))
  }
  if (input.retirementAge === null) {
    missing.push(missingInput('retirement-age'))
  }
  if (input.effectiveTarget <= 0) {
    missing.push(missingInput('retirement-income-target'))
  }
  if (input.investmentAccountCount === 0) {
    missing.push(missingInput('accounts'))
  }

  return missing
}

export function retirementReadinessInputs(
  snapshot: Snapshot,
): RetirementReadinessInputs {
  return {
    currentAge: snapshot.profile.currentAge,
    retirementAge: snapshot.profile.retirementAge,
    effectiveTarget: effectiveRetirementIncomeTarget(snapshot),
    investmentAccountCount: investmentAccounts(snapshot).length,
  }
}

function touchesInvestmentAccount(
  transfer: Pick<RetirementTransferInput, 'source' | 'destination'>,
  investmentIds: Set<string>,
): boolean {
  return (
    (transfer.source.kind === 'account' &&
      investmentIds.has(transfer.source.id)) ||
    (transfer.destination.kind === 'account' &&
      investmentIds.has(transfer.destination.id))
  )
}

/**
 * Transfers that can change the retirement portfolio: either endpoint is an
 * Investment Account. Cash-to-cash, Income-to-cash, and Costs flows are
 * excluded, as are Transfers that move no money.
 */
export function eligibleOngoingTransfers(snapshot: Snapshot): Transfer[] {
  const investmentIds = new Set(
    investmentAccounts(snapshot).map((account) => account.id),
  )

  return snapshot.transfers.filter(
    (transfer) =>
      transfer.monthlyAmount > 0 &&
      touchesInvestmentAccount(transfer, investmentIds),
  )
}

export function buildRetirementPlanInput(
  snapshot: Snapshot,
): RetirementPlanInput {
  return {
    accounts: investmentAccounts(snapshot).map((account) => ({
      id: account.id,
      name: account.name,
      startingBalance: account.balance,
      annualRate: account.annualRate,
      taxOnWithdrawal: account.taxOnWithdrawal,
    })),
    transfers: snapshot.transfers.map((transfer) => ({
      source: transfer.source,
      destination: transfer.destination,
      monthlyAmount: transfer.monthlyAmount,
    })),
    currentAge: snapshot.profile.currentAge,
    retirementAge: snapshot.profile.retirementAge,
    inflationRate: snapshot.profile.inflationRate,
    includeInflation: snapshot.profile.includeInflation,
    includeOngoingTransfers: snapshot.profile.includeOngoingTransfers,
    withdrawalRate: snapshot.profile.withdrawalRate,
    effectiveWithdrawalTaxRate:
      snapshot.profile.effectiveWithdrawalTaxRate,
    retirementIncomeTarget: effectiveRetirementIncomeTarget(snapshot),
  }
}

export function retirementIncomeTargetAtAge(
  target: number,
  currentAge: number,
  age: number,
  inflationRate: number,
  includeInflation: boolean,
): number {
  if (!includeInflation) {
    return target
  }
  return target * (1 + inflationRate) ** (age - currentAge)
}

/**
 * The first age in the yearly series where projected net retirement income
 * meets or exceeds the Retirement Income Target for that age. The series
 * already carries the inflation-adjusted target from the projection engine.
 */
export function retirementReadiness(
  series: readonly ReadinessYear[],
  effectiveTarget: number,
  includeInflation: boolean,
  currentAge: number,
): number | null {
  if (effectiveTarget <= 0) {
    return null
  }

  for (const year of series) {
    if (year.age < currentAge) {
      continue
    }
    const target = includeInflation ? year.targetAtAge : effectiveTarget
    if (year.netIncome >= target) {
      return year.age
    }
  }

  return null
}

/**
 * The first age at which the projected portfolio is large enough to fund the
 * Retirement Income Target at the Withdrawal Rate: portfolio ≥ target ÷ rate.
 * Unlike readiness, this scans accumulation years too, so it can fall before
 * the desired retirement age. Returns null when the target or rate is missing
 * or the portfolio never reaches the required amount by the end of the series.
 */
export function ableToRetireAge(
  series: readonly PortfolioThresholdYear[],
  effectiveTarget: number,
  includeInflation: boolean,
  withdrawalRate: number,
  currentAge: number,
): number | null {
  if (effectiveTarget <= 0 || withdrawalRate <= 0) {
    return null
  }

  for (const year of series) {
    if (year.age < currentAge) {
      continue
    }
    const target = includeInflation ? year.targetAtAge : effectiveTarget
    const requiredPortfolio = target / withdrawalRate
    if (year.startingPortfolio >= requiredPortfolio) {
      return year.age
    }
  }

  return null
}

/**
 * Summarises the projection as a Long-Term Rating. Readiness is deliberately
 * not recalculated here: it comes from retirementReadiness over the projected
 * yearly series. Missing inputs win over every other rule.
 */
export function longTermRating(
  readiness: number | null,
  retirementAge: number,
  portfolio: number,
  missingInputs: readonly RetirementMissingInput[],
): LongTermRatingResult {
  if (missingInputs.length > 0) {
    return { kind: 'not-enough-data', missingInputs: [...missingInputs] }
  }

  if (!Number.isFinite(portfolio) || portfolio <= 0) {
    return { kind: 'rated', rating: 'at-risk', readiness }
  }

  if (readiness === null) {
    return { kind: 'rated', rating: 'at-risk', readiness }
  }

  if (readiness <= retirementAge) {
    return { kind: 'rated', rating: 'on-track', readiness }
  }

  if (readiness <= MAX_RETIREMENT_AGE) {
    return { kind: 'rated', rating: 'needs-attention', readiness }
  }

  return { kind: 'rated', rating: 'at-risk', readiness }
}

export function validateRetirementAges(
  currentAge: number | null,
  retirementAge: number | null,
): RetirementAgeValidation {
  let currentAgeError: string | null = null
  if (currentAge === null) {
    currentAgeError = 'Current age is required.'
  } else if (!Number.isInteger(currentAge)) {
    currentAgeError = 'Current age must be a whole number.'
  } else if (currentAge < MIN_CURRENT_AGE || currentAge > MAX_CURRENT_AGE) {
    currentAgeError = `Current age must be between ${MIN_CURRENT_AGE} and ${MAX_CURRENT_AGE}.`
  }

  let retirementAgeError: string | null = null
  if (retirementAge === null) {
    retirementAgeError = 'Retirement age is required.'
  } else if (!Number.isInteger(retirementAge)) {
    retirementAgeError = 'Retirement age must be a whole number.'
  } else if (retirementAge > MAX_RETIREMENT_AGE) {
    retirementAgeError = `Retirement age must be ${MAX_RETIREMENT_AGE} or less.`
  } else if (
    currentAgeError === null &&
    currentAge !== null &&
    retirementAge <= currentAge
  ) {
    retirementAgeError = `Retirement age must be at least ${currentAge + 1}.`
  }

  return {
    valid: currentAgeError === null && retirementAgeError === null,
    currentAge: currentAgeError,
    retirementAge: retirementAgeError,
  }
}

function assertValidPlan(input: RetirementPlanInput): void {
  const ages = validateRetirementAges(input.currentAge, input.retirementAge)
  if (!ages.valid) {
    throw new Error(
      ages.currentAge ?? ages.retirementAge ?? 'Invalid retirement ages',
    )
  }

  for (const account of input.accounts) {
    if (
      !Number.isFinite(account.startingBalance) ||
      !Number.isFinite(account.annualRate) ||
      account.annualRate <= -1
    ) {
      throw new Error(`Account ${account.id} has invalid retirement inputs`)
    }
  }
  if (!Number.isFinite(input.withdrawalRate) || input.withdrawalRate < 0) {
    throw new Error('Withdrawal rate must be zero or more')
  }
  if (
    !Number.isFinite(input.effectiveWithdrawalTaxRate) ||
    input.effectiveWithdrawalTaxRate < 0
  ) {
    throw new Error('Effective withdrawal tax rate must be zero or more')
  }
}

function applyTransfers(
  accounts: WorkingAccount[],
  accountsById: Map<string, WorkingAccount>,
  transfers: RetirementTransferInput[],
): void {
  const deltas = new Map<string, number>()

  for (const transfer of transfers) {
    if (!Number.isFinite(transfer.monthlyAmount) || transfer.monthlyAmount <= 0) {
      continue
    }

    if (transfer.source.kind === 'account') {
      const source = accountsById.get(transfer.source.id)
      if (source) {
        deltas.set(
          source.id,
          (deltas.get(source.id) ?? 0) - transfer.monthlyAmount,
        )
      }
    }

    if (transfer.destination.kind === 'account') {
      const destination = accountsById.get(transfer.destination.id)
      if (destination) {
        deltas.set(
          destination.id,
          (deltas.get(destination.id) ?? 0) + transfer.monthlyAmount,
        )
      }
    }
  }

  for (const account of accounts) {
    account.balance += deltas.get(account.id) ?? 0
  }
}

function accumulateYear(
  accounts: WorkingAccount[],
  accountsById: Map<string, WorkingAccount>,
  transfers: RetirementTransferInput[],
): void {
  for (let month = 0; month < 12; month += 1) {
    for (const account of accounts) {
      account.balance *= 1 + account.monthlyRate
    }
    applyTransfers(accounts, accountsById, transfers)
  }
}

/**
 * Draws equal dollar shares across Accounts with balances. When an Account
 * cannot cover its share, its balance is taken and the shortfall is spread
 * equally across the remaining funded Accounts. Each round exhausts at least
 * one Account, so this terminates.
 */
function allocateWithdrawal(
  accounts: WorkingAccount[],
  target: number,
): Map<string, number> {
  const withdrawals = new Map(accounts.map((account) => [account.id, 0]))
  let remaining = target
  let eligible = accounts.filter((account) => account.balance > EPSILON)

  while (remaining > EPSILON && eligible.length > 0) {
    const share = remaining / eligible.length
    const covered: WorkingAccount[] = []
    let shortfall = 0

    for (const account of eligible) {
      if (account.balance >= share - EPSILON) {
        const amount = Math.min(account.balance, share)
        account.balance -= amount
        withdrawals.set(
          account.id,
          (withdrawals.get(account.id) ?? 0) + amount,
        )
        covered.push(account)
      } else {
        shortfall += share - account.balance
        withdrawals.set(
          account.id,
          (withdrawals.get(account.id) ?? 0) + account.balance,
        )
        account.balance = 0
      }
    }

    if (shortfall <= EPSILON) {
      remaining = 0
    } else {
      remaining = shortfall
      eligible = covered.filter((account) => account.balance > EPSILON)
    }
  }

  return withdrawals
}

function accountYear(
  account: WorkingAccount,
  grossWithdrawal: number,
  tax: number,
  endingBalance: number,
): RetirementAccountYear {
  return {
    accountId: account.id,
    accountName: account.name,
    startingBalance: account.balance,
    grossWithdrawal,
    tax,
    netIncome: grossWithdrawal - tax,
    endingBalance,
  }
}

export function runRetirementProjection(
  input: RetirementPlanInput,
): RetirementProjection {
  assertValidPlan(input)

  const currentAge = input.currentAge as number
  const accounts: WorkingAccount[] = input.accounts.map((account) => ({
    ...account,
    balance: account.startingBalance,
    monthlyRate: effectiveMonthlyRate(account.annualRate),
  }))
  const accountsById = new Map(
    accounts.map((account) => [account.id, account]),
  )
  const investmentIds = new Set(accountsById.keys())
  const transfers = input.includeOngoingTransfers
    ? input.transfers.filter((transfer) =>
        touchesInvestmentAccount(transfer, investmentIds),
      )
    : []

  const sumBalances = () =>
    accounts.reduce((total, account) => total + account.balance, 0)
  const years: RetirementYear[] = []

  for (let age = currentAge; age < input.retirementAge; age += 1) {
    const startingValues = new Map(
      accounts.map((account) => [account.id, account.balance]),
    )
    const startingPortfolio = sumBalances()

    accumulateYear(accounts, accountsById, transfers)

    const perAccount = accounts.map((account) => {
      const startingBalance = startingValues.get(account.id) ?? 0
      const row = accountYear(account, 0, 0, account.balance)
      return { ...row, startingBalance }
    })

    years.push({
      age,
      startingPortfolio,
      grossWithdrawal: 0,
      tax: 0,
      netIncome: 0,
      endingPortfolio: sumBalances(),
      targetAtAge: retirementIncomeTargetAtAge(
        input.retirementIncomeTarget,
        currentAge,
        age,
        input.inflationRate,
        input.includeInflation,
      ),
      perAccount,
    })
  }

  for (let age = input.retirementAge; age <= MAX_RETIREMENT_AGE; age += 1) {
    const startingValues = new Map(
      accounts.map((account) => [account.id, account.balance]),
    )
    const startingPortfolio = sumBalances()
    const target = startingPortfolio * input.withdrawalRate
    const withdrawals = allocateWithdrawal(accounts, target)

    let grossWithdrawal = 0
    let tax = 0
    const perAccount: RetirementAccountYear[] = []

    for (const account of accounts) {
      const gross = withdrawals.get(account.id) ?? 0
      const accountTax = account.taxOnWithdrawal
        ? gross * input.effectiveWithdrawalTaxRate
        : 0
      grossWithdrawal += gross
      tax += accountTax
      const startingBalance = startingValues.get(account.id) ?? 0

      account.balance *= 1 + account.annualRate

      perAccount.push({
        accountId: account.id,
        accountName: account.name,
        startingBalance,
        grossWithdrawal: gross,
        tax: accountTax,
        netIncome: gross - accountTax,
        endingBalance: account.balance,
      })
    }

    years.push({
      age,
      startingPortfolio,
      grossWithdrawal,
      tax,
      netIncome: grossWithdrawal - tax,
      endingPortfolio: sumBalances(),
      targetAtAge: retirementIncomeTargetAtAge(
        input.retirementIncomeTarget,
        currentAge,
        age,
        input.inflationRate,
        input.includeInflation,
      ),
      perAccount,
    })
  }

  return {
    startingPortfolio: input.accounts.reduce(
      (total, account) => total + account.startingBalance,
      0,
    ),
    currentAge,
    retirementAge: input.retirementAge,
    retirementIncomeTarget: input.retirementIncomeTarget,
    years,
  }
}
