import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { Badge } from '@/components/ui/badge'
import { AddSavingsGoalForm } from '@/components/dashboard/AddSavingsGoalForm'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  shortTermRating,
  type CashReserveAllocationItem,
} from '@/domain/shortTerm'
import { formatCurrency, formatMonths, formatPercent } from '@/lib/format'

type ItemStatus = 'no-target' | 'funded' | 'not-funded'

function itemStatus(item: CashReserveAllocationItem): ItemStatus {
  if (item.kind === 'goal' && item.targetAmount === null) {
    return 'no-target'
  }
  return item.funded ? 'funded' : 'not-funded'
}

const STATUS_LABEL: Record<ItemStatus, string> = {
  'no-target': 'No target',
  funded: 'Funded',
  'not-funded': 'Not funded',
}

const STATUS_VARIANT: Record<ItemStatus, 'neutral' | 'default' | 'destructive'> =
  {
    'no-target': 'neutral',
    funded: 'default',
    'not-funded': 'destructive',
  }

export function ShortTermRatingPanel() {
  const { snapshot, updateProfile, movePriorityItem } = useSnapshot()
  const rating = shortTermRating(snapshot)
  const monthsInput = useRef<HTMLInputElement>(null)
  const [monthsText, setMonthsText] = useState(
    String(rating.emergencyTargetMonths),
  )

  // Keep the field in step with saved state whenever the user isn't editing it.
  useEffect(() => {
    if (document.activeElement !== monthsInput.current) {
      setMonthsText(String(rating.emergencyTargetMonths))
    }
  }, [rating.emergencyTargetMonths])

  const goalRows = rating.items.filter((item) => item.kind === 'goal')
  const fundableGoalCount =
    rating.fundedGoals.length + rating.unfundedGoals.length
  const hasCosts = rating.monthlyCosts > 0
  const lastIndex = rating.items.length - 1

  function handleMonthsChange(value: string) {
    setMonthsText(value)
    const parsed = Number(value)
    if (value.trim() !== '' && Number.isFinite(parsed) && parsed >= 0) {
      updateProfile({ emergencyTargetMonths: parsed })
    }
  }

  // An empty or invalid field was never saved, so show the saved value again.
  function handleMonthsBlur() {
    setMonthsText(String(rating.emergencyTargetMonths))
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <CardTitle>
          <h2 className="text-xl">Short-term rating</h2>
        </CardTitle>
        <Badge variant="neutral">
          {rating.fundedGoals.length} of {fundableGoalCount} goals funded
        </Badge>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-xs font-heading">Cash Reserve</dt>
            <dd className="text-lg">{formatCurrency(rating.cashReserve)}</dd>
          </div>
          <div>
            <dt className="text-xs font-heading">Total Coverage</dt>
            <dd className="text-lg">
              {rating.totalCoverage === null ? (
                <Link
                  className="underline underline-offset-4"
                  to="/setup?section=budget"
                >
                  Add monthly costs
                </Link>
              ) : (
                formatMonths(rating.totalCoverage)
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-heading">Emergency Fund</dt>
            <dd className="text-lg">
              {!hasCosts
                ? 'Add monthly costs'
                : rating.emergencyPercentFunded === null
                  ? '—'
                  : `${formatPercent(rating.emergencyPercentFunded)} funded`}
            </dd>
          </div>
        </dl>

        <div className="grid max-w-xs gap-2">
          <Label htmlFor="emergency-target-months">
            Emergency Target (months)
          </Label>
          <Input
            ref={monthsInput}
            id="emergency-target-months"
            type="number"
            min={0}
            step={0.5}
            inputMode="decimal"
            value={monthsText}
            onChange={(event) => handleMonthsChange(event.target.value)}
            onBlur={handleMonthsBlur}
          />
        </div>

        {rating.emergencyTargetAmount > 0 ? (
          <Progress
            value={rating.emergencyPercentFunded ?? 0}
            aria-label="Emergency Fund funded"
          >
            <ProgressLabel>Emergency Fund</ProgressLabel>
            <ProgressValue>
              {() =>
                `${formatCurrency(rating.emergencyAllocated)} of ${formatCurrency(rating.emergencyTargetAmount)}`
              }
            </ProgressValue>
          </Progress>
        ) : null}

        {goalRows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No Savings Goals yet</EmptyTitle>
              <EmptyDescription>
                Add a Savings Goal to see how your Cash Reserve covers it after
                the Emergency Fund.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Link
                className={buttonVariants({ variant: 'neutral' })}
                to="/setup?section=savings-goals"
              >
                Add a Savings Goal
              </Link>
            </EmptyContent>
          </Empty>
        ) : null}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Priority</TableHead>
              <TableHead>Item</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Saved so far</TableHead>
              <TableHead>Covered by allocation</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rating.items.map((item, index) => {
              const status = itemStatus(item)
              return (
                <TableRow
                  key={item.id}
                  className={
                    item.kind === 'emergency' ? 'bg-background' : undefined
                  }
                >
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        size="icon-xs"
                        variant="neutral"
                        aria-label={`Move ${item.name} up`}
                        disabled={index === 0}
                        onClick={() => movePriorityItem(item.id, 'up')}
                      >
                        <ArrowUp aria-hidden="true" />
                      </Button>
                      <Button
                        size="icon-xs"
                        variant="neutral"
                        aria-label={`Move ${item.name} down`}
                        disabled={index === lastIndex}
                        onClick={() => movePriorityItem(item.id, 'down')}
                      >
                        <ArrowDown aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {item.name}
                      {item.kind === 'emergency' ? (
                        <Badge variant="neutral">Emergency</Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell>
                    {item.targetAmount === null
                      ? '—'
                      : formatCurrency(item.targetAmount)}
                  </TableCell>
                  <TableCell>
                    {item.currentSaved === null
                      ? '—'
                      : formatCurrency(item.currentSaved)}
                  </TableCell>
                  <TableCell>{formatCurrency(item.allocated)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[status]}>
                      {STATUS_LABEL[status]}
                    </Badge>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>

        <AddSavingsGoalForm />
      </CardContent>
    </Card>
  )
}
