import { useEffect, useRef, useState } from 'react'
import { Cell, Pie, PieChart } from 'recharts'
import { Link } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  BUDGET_CATEGORIES,
  getBudgetSlices,
  monthlyCosts,
  type BudgetCategoryKey,
} from '@/domain/budget'
import type { Budget } from '@/domain/types'
import { formatMonthly, formatPercent } from '@/lib/format'

type AmountTexts = Record<BudgetCategoryKey, string>

function amountTexts(budget: Budget): AmountTexts {
  return Object.fromEntries(
    BUDGET_CATEGORIES.map((category) => [
      category.key,
      String(budget[category.key]),
    ]),
  ) as AmountTexts
}

export function BudgetDonut() {
  const { snapshot, updateBudget } = useSnapshot()
  const slices = getBudgetSlices(snapshot.budget)
  const total = monthlyCosts(snapshot.budget)
  const [amounts, setAmounts] = useState<AmountTexts>(() =>
    amountTexts(snapshot.budget),
  )
  const inputRefs = useRef<
    Partial<Record<BudgetCategoryKey, HTMLInputElement | null>>
  >({})

  // Keep every field in step with saved state while it isn't being edited.
  useEffect(() => {
    setAmounts((current) => {
      const next = { ...current }
      for (const category of BUDGET_CATEGORIES) {
        if (document.activeElement !== inputRefs.current[category.key]) {
          next[category.key] = String(snapshot.budget[category.key])
        }
      }
      return next
    })
  }, [snapshot.budget])

  function handleAmountChange(key: BudgetCategoryKey, value: string) {
    setAmounts((current) => ({ ...current, [key]: value }))
    const parsed = Number(value)
    if (value.trim() !== '' && Number.isFinite(parsed) && parsed >= 0) {
      updateBudget({ [key]: parsed })
    }
  }

  // An empty or invalid field was never saved, so show the saved value again.
  function handleAmountBlur(key: BudgetCategoryKey) {
    setAmounts((current) => ({
      ...current,
      [key]: String(snapshot.budget[key]),
    }))
  }

  const config: ChartConfig = Object.fromEntries(
    slices.map((slice) => [
      slice.key,
      { label: slice.label, color: slice.color },
    ]),
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2 className="text-xl">Budget donut</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {total === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No monthly costs yet</EmptyTitle>
              <EmptyDescription>
                Add your monthly budget categories to see how they split up.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                className={buttonVariants({ variant: 'neutral' })}
                to="/setup?section=budget"
              >
                Set up monthly budget
              </Link>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            <ChartContainer
              config={config}
              className="mx-auto aspect-square max-h-[280px] w-full"
            >
              <PieChart>
                <ChartTooltip
                  content={<ChartTooltipContent nameKey="key" />}
                />
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="key"
                  innerRadius={60}
                  outerRadius={92}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {slices.map((slice) => (
                    <Cell
                      key={slice.key}
                      fill={`var(--color-${slice.key})`}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>

            <p className="font-heading">
              Monthly costs: <strong>{formatMonthly(total)}</strong>
            </p>
          </>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {slices.map((slice) => {
            const inputId = `budget-${slice.key}`
            return (
              <div
                key={slice.key}
                className="grid gap-2 border-2 border-border bg-secondary-background p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor={inputId}
                    className="flex items-center gap-2"
                  >
                    <span
                      aria-hidden="true"
                      className="size-3 rounded-[2px] border border-border"
                      style={{ backgroundColor: slice.color }}
                    />
                    {slice.label}
                  </Label>
                  <span className="flex items-center gap-2 text-sm">
                    <span>{formatMonthly(slice.value)}</span>
                    <Badge variant="neutral">
                      {formatPercent(slice.percent)}
                    </Badge>
                  </span>
                </div>
                <Input
                  ref={(element) => {
                    inputRefs.current[slice.key] = element
                  }}
                  id={inputId}
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={amounts[slice.key]}
                  onChange={(event) =>
                    handleAmountChange(slice.key, event.target.value)
                  }
                  onBlur={() => handleAmountBlur(slice.key)}
                />
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
