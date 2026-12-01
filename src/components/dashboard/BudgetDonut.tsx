import { Cell, Pie, PieChart } from 'recharts'
import { Link } from 'react-router-dom'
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
  Progress,
  ProgressLabel,
  ProgressValue,
} from '@/components/ui/progress'
import { getBudgetSlices, getMonthlyCosts } from '@/domain/budget'
import type { Budget } from '@/domain/types'
import { formatMonthly } from '@/lib/format'

export function BudgetDonut({ budget }: { budget: Budget }) {
  const slices = getBudgetSlices(budget)
  const total = getMonthlyCosts(budget)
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
      <CardContent>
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
          <div className="space-y-4">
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

            <div className="grid gap-3 sm:grid-cols-2">
              {slices.map((slice) => (
                <Progress
                  key={slice.key}
                  value={slice.share * 100}
                  aria-label={`${slice.label} share`}
                >
                  <ProgressLabel>{slice.label}</ProgressLabel>
                  <ProgressValue>
                    {() => formatMonthly(slice.value)}
                  </ProgressValue>
                </Progress>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
