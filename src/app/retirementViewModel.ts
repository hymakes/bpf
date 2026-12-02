import {
  ableToRetireAge,
  buildRetirementPlanInput,
  effectiveRetirementIncomeTarget,
  longTermRating,
  missingRetirementInputs,
  retirementReadiness,
  retirementReadinessInputs,
  runRetirementProjection,
  validateRetirementAges,
  type LongTermRatingValue,
  type RetirementMissingInput,
  type RetirementProjection,
} from '@/domain/retirement'
import type { Snapshot } from '@/domain/types'

export interface RetirementChartPoint {
  age: number
  portfolio: number
  grossWithdrawal: number
  netIncome: number
  targetAtAge: number
}

export const LONG_TERM_RATING_LABELS: Record<LongTermRatingValue, string> = {
  'on-track': 'On track',
  'needs-attention': 'Needs attention',
  'at-risk': 'At risk',
}

export const NOT_ENOUGH_DATA_LABEL = 'Not enough data'

export type RetirementSummary =
  | { kind: 'suppressed' }
  | { kind: 'not-enough-data'; missingInputs: RetirementMissingInput[] }
  | {
      kind: 'rated'
      rating: LongTermRatingValue
      readiness: number | null
      ableToRetireAge: number | null
      markerAge: number | null
      markerPortfolio: number | null
    }

export interface RetirementSummaryInput {
  suppressed: boolean
  missingInputs: readonly RetirementMissingInput[]
  projection: RetirementProjection | null
  effectiveTarget: number
  includeInflation: boolean
  withdrawalRate: number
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

export function readinessLabel(readiness: number | null): string {
  return readiness === null
    ? 'Not ready by age 100'
    : `Ready at age ${readiness}`
}

export function ableToRetireLabel(age: number | null): string {
  return age === null
    ? 'Portfolio never reaches the required amount by age 100'
    : `Able to retire at age ${age}`
}

export function buildRetirementSummary(
  input: RetirementSummaryInput,
): RetirementSummary {
  if (input.suppressed) {
    return { kind: 'suppressed' }
  }

  if (input.missingInputs.length > 0) {
    return { kind: 'not-enough-data', missingInputs: [...input.missingInputs] }
  }

  if (input.projection === null) {
    return { kind: 'suppressed' }
  }

  const readiness = retirementReadiness(
    input.projection.years,
    input.effectiveTarget,
    input.includeInflation,
    input.projection.currentAge,
  )
  const rating = longTermRating(
    readiness,
    input.projection.retirementAge,
    input.projection.startingPortfolio,
    input.missingInputs,
  )

  if (rating.kind === 'not-enough-data') {
    return { kind: 'not-enough-data', missingInputs: rating.missingInputs }
  }

  const ableAge = ableToRetireAge(
    input.projection.years,
    input.effectiveTarget,
    input.includeInflation,
    input.withdrawalRate,
    input.projection.currentAge,
  )
  const ableYear =
    ableAge === null
      ? null
      : (input.projection.years.find((year) => year.age === ableAge) ?? null)
  const markerPortfolio =
    ableYear === null || input.withdrawalRate <= 0
      ? null
      : (input.includeInflation ? ableYear.targetAtAge : input.effectiveTarget) /
        input.withdrawalRate

  return {
    kind: 'rated',
    rating: rating.rating,
    readiness,
    ableToRetireAge: ableAge,
    markerAge: ableAge,
    markerPortfolio,
  }
}

/**
 * The same selector the planner uses, driven by the saved snapshot. The
 * dashboard and planner therefore produce the same rating for the same data.
 */
export function retirementSummaryFromSnapshot(
  snapshot: Snapshot,
): RetirementSummary {
  const ages = validateRetirementAges(
    snapshot.profile.currentAge,
    snapshot.profile.retirementAge,
  )
  const ageErrors = [
    snapshot.profile.currentAge === null ? null : ages.currentAge,
    ages.retirementAge,
  ].filter((error): error is string => error !== null)
  const suppressed = ageErrors.length > 0
  const missingInputs = missingRetirementInputs(
    retirementReadinessInputs(snapshot),
  )

  let projection: RetirementProjection | null = null
  if (!suppressed && ages.valid) {
    try {
      projection = runRetirementProjection(buildRetirementPlanInput(snapshot))
    } catch {
      projection = null
    }
  }

  return buildRetirementSummary({
    suppressed,
    missingInputs,
    projection,
    effectiveTarget: effectiveRetirementIncomeTarget(snapshot),
    includeInflation: snapshot.profile.includeInflation,
    withdrawalRate: snapshot.profile.withdrawalRate,
  })
}
