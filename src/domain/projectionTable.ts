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
): Omit<ProjectionTableRow, 'id' | 'label'> {
  return {
    startingBalance: row.startingBalance,
    returnAmount: row.returnAmount,
    transfersIn: row.transfersIn,
    transfersOut: row.transfersOut,
    endingBalance: row.endingBalance,
  }
}

function toAggregateRow(month: ProjectionMonthRow): ProjectionTableRow {
  return {
    id: `month:${month.monthIndex}`,
    label: formatProjectionMonthLabel(month),
    ...toTableRowValues(month),
  }
}

function toAccountRow(
  row: ProjectionAccountMonth,
): ProjectionTableAccountRow {
  return {
    id: `month:${row.monthIndex}:account:${row.accountId}`,
    accountId: row.accountId,
    label: row.accountName,
    ...toTableRowValues(row),
  }
}

/**
 * Groups a projection result into calendar years → months → aggregate + per-Account rows.
 * The breakdown table renders this directly without doing any math or regrouping.
 */
export function groupProjectionByYear(
  result: ProjectionResult,
  currentYear: number = new Date().getFullYear(),
): ProjectionYearGroup[] {
  const accountRowsByMonth = new Map<number, ProjectionTableAccountRow[]>()
  for (const row of result.accountMonths) {
    const existing = accountRowsByMonth.get(row.monthIndex)
    if (existing) {
      existing.push(toAccountRow(row))
    } else {
      accountRowsByMonth.set(row.monthIndex, [toAccountRow(row)])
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

    activeYear.months.push({
      monthIndex: month.monthIndex,
      year: month.year,
      month: month.month,
      aggregate: toAggregateRow(month),
      accountRows: accountRowsByMonth.get(month.monthIndex) ?? [],
    })
  }

  return years
}
