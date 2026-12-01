import { resolveCostsEdge } from './costs'
import {
  nextCalendarMonth,
  type ProjectionInput,
  type ProjectionYearMonth,
} from './projection'
import type { Snapshot } from './types'

/**
 * Normalizes saved data for the projection engine. What-If Mode will build the
 * same shape from scenario overrides, so this is the only place that knows how
 * a Snapshot maps onto projection input.
 */
export function buildProjectionInput(
  snapshot: Snapshot,
  horizonYears: number,
  today: Date = new Date(),
  startMonth: ProjectionYearMonth = nextCalendarMonth(today),
): ProjectionInput {
  const costsEdge = resolveCostsEdge(snapshot)

  return {
    accounts: snapshot.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      startingBalance: account.balance,
      annualRate: account.annualRate,
    })),
    incomes: snapshot.incomes.map((income) => ({
      id: income.id,
      name: income.name,
      monthlyAmount: income.monthlyAmount,
    })),
    transfers: snapshot.transfers.map((transfer) => ({
      id: transfer.id,
      source: transfer.source,
      destination: transfer.destination,
      monthlyAmount: transfer.monthlyAmount,
    })),
    costs:
      costsEdge.exists && costsEdge.funder
        ? {
            funderAccountId: costsEdge.funder.id,
            monthlyAmount: costsEdge.amount,
          }
        : null,
    horizonYears,
    startMonth,
  }
}
