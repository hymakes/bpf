import type {
  ProjectionAccountMonth,
  ProjectionMonthRow,
  ProjectionResult,
  ProjectionYearMonth,
} from './projection'

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export interface ProjectionTableRow {
  id: string
  label: string
  startingBalance: number
  returnAmount: number
  transfersIn: number
  transfersOut: number
  endingBalance: number
  baselineEndingBalance: number | null
  endingBalanceDelta: number | null
}

export interface ProjectionTableAccountRow extends ProjectionTableRow {
  accountId: string
}

export interface ProjectionMonthGroup extends ProjectionYearMonth {
  monthIndex: number
  aggregate: ProjectionTableRow
  accountRows: ProjectionTableAccountRow[]
}

export interface ProjectionYearGroup {
  year: number
  isCurrentYear: boolean
  months: ProjectionMonthGroup[]
}

export function formatProjectionMonthLabel({
  year,
  month,
}: ProjectionYearMonth): string {
  const name = MONTH_NAMES[month - 1] ?? String(month)
  return `${name} ${year}`
}

function toTableRowValues(
  row: ProjectionMonthRow,
  baselineEndingBalance: number | null,
): Omit<ProjectionTableRow, 'id' | 'label'> {
  return {
    startingBalance: row.startingBalance,
    returnAmount: row.returnAmount,
    transfersIn: row.transfersIn,
    transfersOut: row.transfersOut,
    endingBalance: row.endingBalance,
    baselineEndingBalance,
    endingBalanceDelta:
      baselineEndingBalance !== null
        ? row.endingBalance - baselineEndingBalance
        : null,
  }
}

function toAggregateRow(
  month: ProjectionMonthRow,
  baselineEndingBalance: number | null,
): ProjectionTableRow {
  return {
    id: `month:${month.monthIndex}`,
    label: formatProjectionMonthLabel(month),
    ...toTableRowValues(month, baselineEndingBalance),
  }
}

function toAccountRow(
  row: ProjectionAccountMonth,
  baselineEndingBalance: number | null,
): ProjectionTableAccountRow {
  return {
    id: `month:${row.monthIndex}:account:${row.accountId}`,
    accountId: row.accountId,
    label: row.accountName,
    ...toTableRowValues(row, baselineEndingBalance),
  }
}

/**
 * Groups a projection result into calendar years → months → aggregate + per-Account rows.
 * The breakdown table renders this directly without doing any math or regrouping.
 */
export function groupProjectionByYear(
  result: ProjectionResult,
  currentYear: number = new Date().getFullYear(),
  baselineResult: ProjectionResult | null = null,
): ProjectionYearGroup[] {
  const baselineMonthEnding = new Map<number, number>()
  const baselineAccountEnding = new Map<string, number>()

  if (baselineResult) {
    for (const month of baselineResult.months) {
      baselineMonthEnding.set(month.monthIndex, month.endingBalance)
    }
    for (const row of baselineResult.accountMonths) {
      baselineAccountEnding.set(
        `${row.monthIndex}:${row.accountId}`,
        row.endingBalance,
      )
    }
  }

  const accountRowsByMonth = new Map<number, ProjectionTableAccountRow[]>()
  for (const row of result.accountMonths) {
    const baseline =
      baselineAccountEnding.get(`${row.monthIndex}:${row.accountId}`) ?? null
    const accountRow = toAccountRow(row, baseline)
    const existing = accountRowsByMonth.get(row.monthIndex)
    if (existing) {
      existing.push(accountRow)
    } else {
      accountRowsByMonth.set(row.monthIndex, [accountRow])
    }
  }

  const years: ProjectionYearGroup[] = []
  let activeYear: ProjectionYearGroup | null = null

  for (const month of result.months) {
    if (!activeYear || activeYear.year !== month.year) {
      activeYear = {
        year: month.year,
        isCurrentYear: month.year === currentYear,
        months: [],
      }
      years.push(activeYear)
    }

    const baseline = baselineMonthEnding.get(month.monthIndex) ?? null
    activeYear.months.push({
      monthIndex: month.monthIndex,
      year: month.year,
      month: month.month,
      aggregate: toAggregateRow(month, baseline),
      accountRows: accountRowsByMonth.get(month.monthIndex) ?? [],
    })
  }

  return years
}
