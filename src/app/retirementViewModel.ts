import type { RetirementProjection } from '@/domain/retirement'

export interface RetirementChartPoint {
  age: number
  portfolio: number
  grossWithdrawal: number
  netIncome: number
  targetAtAge: number
}

/**
 * Chart data uses the portfolio at the start of each age, so the first point
 * equals the Starting Portfolio and the series ends at age 100.
 */
export function buildRetirementChartData(
  projection: RetirementProjection,
): RetirementChartPoint[] {
  return projection.years.map((year) => ({
    age: year.age,
    portfolio: year.startingPortfolio,
    grossWithdrawal: year.grossWithdrawal,
    netIncome: year.netIncome,
    targetAtAge: year.targetAtAge,
  }))
}
