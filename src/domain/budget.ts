import type { Budget } from './types'

export function getMonthlyCosts(budget: Budget): number {
  return Object.values(budget).reduce((total, amount) => total + amount, 0)
}
