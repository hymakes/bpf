import { ChevronDown, ChevronRight } from 'lucide-react'
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { ProjectionResult } from '@/domain/projection'
import {
  groupProjectionByYear,
  type ProjectionTableRow,
} from '@/domain/projectionTable'
import { formatCurrency, formatSignedCurrencyDelta } from '@/lib/format'
import { cn } from '@/lib/utils'

function toggleSetItem(previous: Set<number>, item: number): Set<number> {
  const next = new Set(previous)
  if (next.has(item)) {
    next.delete(item)
  } else {
    next.add(item)
  }
  return next
}

function CurrencyCell({
  amount,
  baselineAmount = null,
  deltaAmount = null,
}: {
  amount: number
  baselineAmount?: number | null
  deltaAmount?: number | null
}) {
  const isNegative = amount < 0

  return (
    <TableCell
      className={cn(
        'text-right tabular-nums',
        isNegative && 'font-heading text-chart-2',
      )}
    >
      <span data-negative={isNegative ? 'true' : undefined}>
        {formatCurrency(amount)}
      </span>
      {baselineAmount !== null && deltaAmount !== null ? (
        <span className="block text-xs font-base text-foreground">
          Saved: {formatCurrency(baselineAmount)} (
          {formatSignedCurrencyDelta(deltaAmount)})
        </span>
      ) : null}
    </TableCell>
  )
}

function BreakdownValueCells({ row }: { row: ProjectionTableRow }) {
  return (
    <>
      <CurrencyCell amount={row.startingBalance} />
      <CurrencyCell amount={row.returnAmount} />
      <CurrencyCell amount={row.transfersIn} />
      <CurrencyCell amount={row.transfersOut} />
      <CurrencyCell
        amount={row.endingBalance}
        baselineAmount={row.baselineEndingBalance}
        deltaAmount={row.endingBalanceDelta}
      />
    </>
  )
}

export function ProjectionBreakdownTable({
  result,
  baselineResult = null,
  currentYear = new Date().getFullYear(),
}: {
  result: ProjectionResult
  baselineResult?: ProjectionResult | null
  currentYear?: number
}) {
  const yearGroups = useMemo(
    () => groupProjectionByYear(result, currentYear, baselineResult),
    [result, currentYear, baselineResult],
  )
  const [collapsedYears, setCollapsedYears] = useState<Set<number>>(
    () => new Set(),
  )
  const [expandedMonths, setExpandedMonths] = useState<Set<number>>(
    () => new Set(),
  )

  useEffect(() => {
    setCollapsedYears(new Set())
    setExpandedMonths(new Set())
  }, [result])

  const toggleYear = useCallback((year: number) => {
    setCollapsedYears((previous) => toggleSetItem(previous, year))
  }, [])

  const toggleMonth = useCallback((monthIndex: number) => {
    setExpandedMonths((previous) => toggleSetItem(previous, monthIndex))
  }, [])

  const handleYearJump = useCallback((value: string | null) => {
    if (!value) {
      return
    }
    const yearNumber = Number(value)
    setCollapsedYears((previous) => {
      if (!previous.has(yearNumber)) {
        return previous
      }
      const next = new Set(previous)
      next.delete(yearNumber)
      return next
    })

    const target = document.getElementById(`projection-year-${value}`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  return (
    <section
      aria-label="Monthly breakdown"
      className="space-y-4 border-2 border-border bg-secondary-background p-4 shadow-shadow"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl">Monthly breakdown</h2>
          <p className="text-sm">
            Expand any month to see per-Account balances and transfers.
          </p>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="projection-year-jump">Jump to year</Label>
          <Select value="" onValueChange={handleYearJump}>
            <SelectTrigger
              id="projection-year-jump"
              aria-label="Jump to year"
              className="w-40"
            >
              <SelectValue placeholder="Select year" />
            </SelectTrigger>
            <SelectContent>
              {yearGroups.map((group) => (
                <SelectItem key={group.year} value={String(group.year)}>
                  {String(group.year)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="max-h-[540px] overflow-auto border-2 border-border bg-background">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-main">
            <TableRow className="bg-main text-main-foreground">
              <TableHead>Month / Account</TableHead>
              <TableHead className="text-right">Starting balance</TableHead>
              <TableHead className="text-right">Return</TableHead>
              <TableHead className="text-right">Transfers in</TableHead>
              <TableHead className="text-right">Transfers out</TableHead>
              <TableHead className="text-right">Ending balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {yearGroups.map((group) => {
              const yearOpen = !collapsedYears.has(group.year)

              return (
                <Fragment key={group.year}>
                  <TableRow
                    id={`projection-year-${group.year}`}
                    className="bg-background"
                  >
                    <TableCell colSpan={6} className="p-2">
                      <Collapsible
                        open={yearOpen}
                        onOpenChange={() => toggleYear(group.year)}
                      >
                        <CollapsibleTrigger
                          render={
                            <Button
                              type="button"
                              variant="neutral"
                              size="sm"
                              className="w-full justify-start font-heading"
                            />
                          }
                        >
                          {yearOpen ? (
                            <ChevronDown className="size-4" />
                          ) : (
                            <ChevronRight className="size-4" />
                          )}
                          <span>{group.year}</span>
                          {group.isCurrentYear ? (
                            <Badge variant="default">Current year</Badge>
                          ) : null}
                        </CollapsibleTrigger>
                      </Collapsible>
                    </TableCell>
                  </TableRow>

                  {yearOpen
                    ? group.months.map((month) => {
                        const monthOpen = expandedMonths.has(month.monthIndex)

                        return (
                          <Fragment key={month.monthIndex}>
                            <TableRow className="font-heading">
                              <TableCell>
                                <Collapsible
                                  open={monthOpen}
                                  onOpenChange={() =>
                                    toggleMonth(month.monthIndex)
                                  }
                                >
                                  <CollapsibleTrigger
                                    render={
                                      <Button
                                        type="button"
                                        variant="noShadow"
                                        size="xs"
                                        className="bg-transparent font-heading text-foreground"
                                      />
                                    }
                                  >
                                    {monthOpen ? (
                                      <ChevronDown className="size-4 shrink-0" />
                                    ) : (
                                      <ChevronRight className="size-4 shrink-0" />
                                    )}
                                    <span>{month.aggregate.label}</span>
                                  </CollapsibleTrigger>
                                </Collapsible>
                              </TableCell>
                              <BreakdownValueCells row={month.aggregate} />
                            </TableRow>

                            {monthOpen
                              ? month.accountRows.map((accountRow) => (
                                  <TableRow
                                    key={accountRow.id}
                                    className="bg-background text-sm"
                                  >
                                    <TableCell className="pl-10">
                                      {accountRow.label}
                                    </TableCell>
                                    <BreakdownValueCells row={accountRow} />
                                  </TableRow>
                                ))
                              : null}
                          </Fragment>
                        )
                      })
                    : null}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
