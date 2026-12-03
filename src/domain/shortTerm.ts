import { isCashAccount } from './accountTypes'
import { monthlyCosts } from './budget'
import { EMERGENCY_FUND_ID } from './constants'
import type { Snapshot } from './types'

export { monthlyCosts }

/**
 * The combined balance of all cash and savings Accounts. Investment Accounts
 * are excluded: they fund retirement, not short-term needs.
 */
export function cashReserve(snapshot: Snapshot): number {
  return snapshot.accounts
    .filter(isCashAccount)
    .reduce((total, account) => total + account.balance, 0)
}

/** The Emergency Fund target in dollars: Emergency Target months × Monthly Costs. */
export function emergencyTargetAmount(snapshot: Snapshot): number {
  return snapshot.profile.emergencyTargetMonths * monthlyCosts(snapshot.budget)
}

/**
 * Total Coverage in months. Returns null when Monthly Costs is zero so the UI
 * can show an "add monthly costs" message instead of dividing by zero.
 */
export function totalCoverage(snapshot: Snapshot): number | null {
  const costs = monthlyCosts(snapshot.budget)
  return costs > 0 ? cashReserve(snapshot) / costs : null
}

export interface CashReserveAllocationItem {
  id: string
  kind: 'emergency' | 'goal'
  name: string
  /** Null for a Savings Goal that has no target amount yet. */
  targetAmount: number | null
  allocated: number
  funded: boolean
  shortfall: number
  /** Progress only for goals; never affects the allocation. Null for the fund. */
  currentSaved: number | null
}

type Allocation = Pick<
  CashReserveAllocationItem,
  'allocated' | 'funded' | 'shortfall'
>

/** Fund up to a target from the remaining reserve; pure and non-destructive. */
function fundUpToTarget(
  target: number,
  remaining: number,
): Allocation & { remaining: number } {
  const allocated = Math.min(remaining, target)
  return {
    allocated,
    funded: allocated >= target,
    shortfall: Math.max(0, target - allocated),
    remaining: remaining - allocated,
  }
}

function allocationItem(
  id: string,
  kind: CashReserveAllocationItem['kind'],
  name: string,
  targetAmount: number | null,
  allocation: Allocation,
  currentSaved: number | null,
): CashReserveAllocationItem {
  return {
    id,
    kind,
    name,
    targetAmount,
    allocated: allocation.allocated,
    funded: allocation.funded,
    shortfall: allocation.shortfall,
    currentSaved,
  }
}

/**
 * A non-destructive walk of the Priority Order: fund the Emergency Fund up to
 * its target and each Savings Goal up to its full target, in order, until the
 * Cash Reserve is exhausted. Goals without a target are kept as rows but
 * consume none of the reserve. Saved amounts are progress only.
 */
export function allocateCashReserve(
  snapshot: Snapshot,
): CashReserveAllocationItem[] {
  let remaining = cashReserve(snapshot)
  const goalsById = new Map(
    snapshot.savingsGoals.map((goal) => [goal.id, goal]),
  )
  const items: CashReserveAllocationItem[] = []

  for (const id of snapshot.priorityOrder) {
    if (id === EMERGENCY_FUND_ID) {
      const target = emergencyTargetAmount(snapshot)
      const result = fundUpToTarget(target, remaining)
      remaining = result.remaining
      items.push(
        allocationItem(id, 'emergency', 'Emergency Fund', target, result, null),
      )
      continue
    }

    const goal = goalsById.get(id)
    if (!goal) {
      continue
    }

    if (goal.targetAmount === null) {
      items.push(
        allocationItem(
          id,
          'goal',
          goal.name,
          null,
          { allocated: 0, funded: false, shortfall: 0 },
          goal.currentSaved,
        ),
      )
      continue
    }

    const result = fundUpToTarget(goal.targetAmount, remaining)
    remaining = result.remaining
    items.push(
      allocationItem(
        id,
        'goal',
        goal.name,
        goal.targetAmount,
        result,
        goal.currentSaved,
      ),
    )
  }

  return items
}

export interface ShortTermRating {
  monthlyCosts: number
  cashReserve: number
  emergencyTargetMonths: number
  emergencyTargetAmount: number
  emergencyAllocated: number
  /** Null when the Emergency Fund target is zero (no Monthly Costs). */
  emergencyPercentFunded: number | null
  totalCoverage: number | null
  items: CashReserveAllocationItem[]
  fundedGoals: CashReserveAllocationItem[]
  unfundedGoals: CashReserveAllocationItem[]
}

/** The dashboard view of a Cash Reserve Allocation. */
export function shortTermRating(snapshot: Snapshot): ShortTermRating {
  const items = allocateCashReserve(snapshot)
  const emergency = items.find((item) => item.kind === 'emergency')
  const emergencyTarget = emergency?.targetAmount ?? 0
  const emergencyAllocated = emergency?.allocated ?? 0
  const goalItems = items.filter(
    (item) => item.kind === 'goal' && item.targetAmount !== null,
  )

  return {
    monthlyCosts: monthlyCosts(snapshot.budget),
    cashReserve: cashReserve(snapshot),
    emergencyTargetMonths: snapshot.profile.emergencyTargetMonths,
    emergencyTargetAmount: emergencyTarget,
    emergencyAllocated,
    emergencyPercentFunded:
      emergencyTarget > 0 ? (emergencyAllocated / emergencyTarget) * 100 : null,
    totalCoverage: totalCoverage(snapshot),
    items,
    fundedGoals: goalItems.filter((item) => item.funded),
    unfundedGoals: goalItems.filter((item) => !item.funded),
  }
}

/**
 * Swap an item with its neighbour in the Priority Order. A no-op at the ends
 * or for an unknown id. The Emergency Fund sentinel is never removed, only
 * moved, so it stays present.
 */
export function movePriorityItem(
  snapshot: Snapshot,
  id: string,
  direction: 'up' | 'down',
): Snapshot {
  const order = [...snapshot.priorityOrder]
  const index = order.indexOf(id)
  if (index === -1) {
    return snapshot
  }

  const swapIndex = direction === 'up' ? index - 1 : index + 1
  if (swapIndex < 0 || swapIndex >= order.length) {
    return snapshot
  }

  const swap = order[swapIndex]
  order[swapIndex] = order[index]
  order[index] = swap

  return { ...snapshot, priorityOrder: order }
}
