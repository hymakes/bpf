import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'
import { useSnapshot } from '@/app/SnapshotContext'
import {
  buildRetirementChartData,
  buildRetirementSummary,
} from '@/app/retirementViewModel'
import { FieldError } from '@/components/account-map/formParts'
import { LongTermRatingSummary } from '@/components/retirement/LongTermRatingSummary'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  buildRetirementPlanInput,
  effectiveRetirementIncomeTarget,
  eligibleOngoingTransfers,
  investmentAccounts,
  liveRetirementIncomeTarget,
  MAX_CURRENT_AGE,
  MAX_RETIREMENT_AGE,
  MIN_CURRENT_AGE,
  missingRetirementInputs,
  runRetirementProjection,
  validateRetirementAges,
} from '@/domain/retirement'
import type { Snapshot } from '@/domain/types'
import { formatCurrency } from '@/lib/format'

interface PlannerFields {
  currentAge: string
  retirementAge: string
  inflationRate: string
  withdrawalRate: string
  effectiveWithdrawalTaxRate: string
  retirementIncomeTarget: string
}

const CHART_CONFIG: ChartConfig = {
  portfolio: { label: 'Portfolio value', color: 'var(--chart-1)' },
}

function initialFields(snapshot: Snapshot): PlannerFields {
  return {
    currentAge:
      snapshot.profile.currentAge === null
        ? ''
        : String(snapshot.profile.currentAge),
    retirementAge: String(snapshot.profile.retirementAge),
    inflationRate: String(snapshot.profile.inflationRate * 100),
    withdrawalRate: String(snapshot.profile.withdrawalRate * 100),
    effectiveWithdrawalTaxRate: String(
      snapshot.profile.effectiveWithdrawalTaxRate * 100,
    ),
    retirementIncomeTarget:
      snapshot.profile.retirementIncomeTarget > 0
        ? String(snapshot.profile.retirementIncomeTarget)
        : '',
  }
}

function parseNumber(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed.length === 0) {
    return null
  }
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

function wholeNumberFieldError(
  text: string,
  label: string,
): string | null {
  const trimmed = text.trim()
  if (trimmed.length === 0) {
    return `${label} is required.`
  }
  const value = Number(trimmed)
  return Number.isInteger(value)
    ? null
    : `${label} must be a whole number.`
}

function percentFieldError(
  text: string,
  label: string,
): string | null {
  const trimmed = text.trim()
  if (trimmed.length === 0) {
    return `${label} is required.`
  }
  const value = Number(trimmed)
  if (!Number.isFinite(value)) {
    return `${label} must be a number.`
  }
  if (value < 0 || value > 100) {
    return `${label} must be between 0% and 100%.`
  }
  return null
}

function targetFieldError(text: string): string | null {
  if (text.trim().length === 0) {
    return null
  }
  const value = Number(text)
  if (!Number.isFinite(value)) {
    return 'Retirement Income Target must be a number.'
  }
  return value < 0 ? 'Retirement Income Target must be zero or more.' : null
}

export function RetirementPlannerView() {
  const { snapshot, updateProfile } = useSnapshot()
  const [fields, setFields] = useState<PlannerFields>(() =>
    initialFields(snapshot),
  )

  const investments = investmentAccounts(snapshot)
  const eligibleTransfers = eligibleOngoingTransfers(snapshot)
  const liveDefaultTarget = liveRetirementIncomeTarget(snapshot)
  const fallbackTarget = effectiveRetirementIncomeTarget(snapshot)

  const currentAge = parseNumber(fields.currentAge)
  const retirementAge = parseNumber(fields.retirementAge)
  const ageValidation = validateRetirementAges(currentAge, retirementAge)

  const currentAgeError =
    wholeNumberFieldError(fields.currentAge, 'Current age') ??
    ageValidation.currentAge
  const retirementAgeError =
    wholeNumberFieldError(fields.retirementAge, 'Retirement age') ??
    ageValidation.retirementAge
  const inflationError = percentFieldError(
    fields.inflationRate,
    'Inflation rate',
  )
  const withdrawalError = percentFieldError(
    fields.withdrawalRate,
    'Withdrawal rate',
  )
  const taxError = percentFieldError(
    fields.effectiveWithdrawalTaxRate,
    'Effective withdrawal tax rate',
  )
  const targetError = targetFieldError(fields.retirementIncomeTarget)

  const inputErrors = [
    currentAgeError,
    retirementAgeError,
    inflationError,
    withdrawalError,
    taxError,
    targetError,
  ].filter((error): error is string => error !== null)
  const canProject = inputErrors.length === 0

  const draftSnapshot = useMemo((): Snapshot => {
    const savedTarget = parseNumber(fields.retirementIncomeTarget) ?? 0
    return {
      ...snapshot,
      profile: {
        ...snapshot.profile,
        currentAge,
        retirementAge: retirementAge ?? snapshot.profile.retirementAge,
        inflationRate:
          (parseNumber(fields.inflationRate) ?? 0) / 100,
        withdrawalRate:
          (parseNumber(fields.withdrawalRate) ?? 0) / 100,
        effectiveWithdrawalTaxRate:
          (parseNumber(fields.effectiveWithdrawalTaxRate) ?? 0) / 100,
        retirementIncomeTarget: savedTarget,
      },
    }
  }, [snapshot, fields, currentAge, retirementAge])

  const projection = useMemo(() => {
    if (!canProject) {
      return null
    }
    try {
      return runRetirementProjection(buildRetirementPlanInput(draftSnapshot))
    } catch {
      return null
    }
  }, [canProject, draftSnapshot])

  const chartData = useMemo(
    () => (projection ? buildRetirementChartData(projection) : []),
    [projection],
  )
  const retirementYear = projection?.years.find(
    (year) => year.age === projection.retirementAge,
  )
  const finalYear = projection?.years.find((year) => year.age === 100)
  const effectiveTarget = projection
    ? projection.retirementIncomeTarget
    : fallbackTarget
  const savedTarget = snapshot.profile.retirementIncomeTarget

  // A blank field is missing data, while an out-of-range or malformed value is
  // a validation error that suppresses readiness and the rating entirely.
  const currentAgeMissing = fields.currentAge.trim().length === 0
  const retirementAgeMissing = fields.retirementAge.trim().length === 0
  const blockingErrors = [
    currentAgeMissing ? null : currentAgeError,
    retirementAgeMissing ? null : retirementAgeError,
    inflationError,
    withdrawalError,
    taxError,
    targetError,
  ].filter((error): error is string => error !== null)
  const suppressed = blockingErrors.length > 0
  const effectiveTargetForReadiness = effectiveRetirementIncomeTarget(draftSnapshot)
  const missingInputs = missingRetirementInputs({
    currentAge: currentAgeMissing ? null : currentAge,
    retirementAge: retirementAgeMissing ? null : retirementAge,
    effectiveTarget: effectiveTargetForReadiness,
    investmentAccountCount: investments.length,
  })
  const summary = buildRetirementSummary({
    suppressed,
    missingInputs,
    projection,
    effectiveTarget: effectiveTargetForReadiness,
    includeInflation: snapshot.profile.includeInflation,
    withdrawalRate: draftSnapshot.profile.withdrawalRate,
  })
  const readinessMarker =
    summary.kind === 'rated' &&
    summary.markerAge !== null &&
    summary.markerPortfolio !== null
      ? { age: summary.markerAge, portfolio: summary.markerPortfolio }
      : null

  function setField(key: keyof PlannerFields, value: string) {
    setFields((previous) => ({ ...previous, [key]: value }))
  }

  function handleCurrentAgeChange(value: string) {
    setField('currentAge', value)
    if (value.trim().length === 0) {
      updateProfile({ currentAge: null })
      return
    }
    const parsed = parseNumber(value)
    if (
      parsed !== null &&
      Number.isInteger(parsed) &&
      parsed >= MIN_CURRENT_AGE &&
      parsed <= MAX_CURRENT_AGE
    ) {
      updateProfile({ currentAge: parsed })
    }
  }

  function handleRetirementAgeChange(value: string) {
    setField('retirementAge', value)
    const parsed = parseNumber(value)
    const currentAgeIsValid =
      currentAge === null ||
      (Number.isInteger(currentAge) &&
        currentAge >= MIN_CURRENT_AGE &&
        currentAge <= MAX_CURRENT_AGE)
    if (
      parsed !== null &&
      Number.isInteger(parsed) &&
      parsed <= MAX_RETIREMENT_AGE &&
      currentAgeIsValid &&
      (currentAge === null || parsed > currentAge)
    ) {
      updateProfile({ retirementAge: parsed })
    }
  }

  function handlePercentChange(
    key: keyof PlannerFields,
    profileKey:
      | 'inflationRate'
      | 'withdrawalRate'
      | 'effectiveWithdrawalTaxRate',
    value: string,
  ) {
    setField(key, value)
    const parsed = parseNumber(value)
    if (parsed !== null && parsed >= 0 && parsed <= 100) {
      updateProfile({ [profileKey]: parsed / 100 })
    }
  }

  function handleTargetChange(value: string) {
    setField('retirementIncomeTarget', value)
    if (value.trim().length === 0) {
      updateProfile({ retirementIncomeTarget: 0 })
      return
    }
    const parsed = parseNumber(value)
    if (parsed !== null && parsed >= 0) {
      updateProfile({ retirementIncomeTarget: parsed })
    }
  }

  if (investments.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl">Retirement planner</h1>

        <Empty>
          <EmptyHeader>
            <EmptyTitle>No retirement projection yet</EmptyTitle>
            <EmptyDescription>
              Add an investment account in Setup or the account map. The planner
              uses those balances as the Starting Portfolio.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Link className={buttonVariants()} to="/setup?section=accounts">
              Add an investment account
            </Link>
            <Link
              className={buttonVariants({ variant: 'neutral' })}
              to="/map"
            >
              Back to account map
            </Link>
          </EmptyContent>
        </Empty>

        {summary.kind !== 'suppressed' ? (
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 className="text-xl">Long-Term Rating</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <LongTermRatingSummary
                summary={summary}
                showRatingLabel={false}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Retirement planner</h1>
        <p className="mt-2 max-w-2xl">
          Projects the Starting Portfolio to age 100 with optional ongoing
          Transfers, inflation-adjusted income targets, and per-Account
          withdrawal tax. Inputs save to your profile automatically.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 className="text-xl">Assumptions</h2>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="retirement-current-age">Current age</Label>
                <Input
                  id="retirement-current-age"
                  type="number"
                  min={MIN_CURRENT_AGE}
                  max={MAX_CURRENT_AGE}
                  step={1}
                  inputMode="numeric"
                  value={fields.currentAge}
                  onChange={(event) =>
                    handleCurrentAgeChange(event.target.value)
                  }
                  aria-invalid={currentAgeError !== null}
                  aria-describedby={
                    currentAgeError !== null
                      ? 'retirement-current-age-error'
                      : undefined
                  }
                />
                <FieldError
                  id="retirement-current-age-error"
                  message={currentAgeError ?? undefined}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="retirement-age">Retirement age</Label>
                <Input
                  id="retirement-age"
                  type="number"
                  min={
                    currentAge !== null && Number.isInteger(currentAge)
                      ? currentAge + 1
                      : 19
                  }
                  max={MAX_RETIREMENT_AGE}
                  step={1}
                  inputMode="numeric"
                  value={fields.retirementAge}
                  onChange={(event) =>
                    handleRetirementAgeChange(event.target.value)
                  }
                  aria-invalid={retirementAgeError !== null}
                  aria-describedby={
                    retirementAgeError !== null
                      ? 'retirement-age-error'
                      : undefined
                  }
                />
                <FieldError
                  id="retirement-age-error"
                  message={retirementAgeError ?? undefined}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="retirement-inflation">Inflation rate (%)</Label>
                <Input
                  id="retirement-inflation"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  inputMode="decimal"
                  value={fields.inflationRate}
                  onChange={(event) =>
                    handlePercentChange(
                      'inflationRate',
                      'inflationRate',
                      event.target.value,
                    )
                  }
                  aria-invalid={inflationError !== null}
                  aria-describedby={
                    inflationError !== null
                      ? 'retirement-inflation-error'
                      : undefined
                  }
                />
                <FieldError
                  id="retirement-inflation-error"
                  message={inflationError ?? undefined}
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="retirement-withdrawal-rate">
                  Withdrawal rate (%)
                </Label>
                <Input
                  id="retirement-withdrawal-rate"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  inputMode="decimal"
                  value={fields.withdrawalRate}
                  onChange={(event) =>
                    handlePercentChange(
                      'withdrawalRate',
                      'withdrawalRate',
                      event.target.value,
                    )
                  }
                  aria-invalid={withdrawalError !== null}
                  aria-describedby={
                    withdrawalError !== null
                      ? 'retirement-withdrawal-rate-error'
                      : undefined
                  }
                />
                <FieldError
                  id="retirement-withdrawal-rate-error"
                  message={withdrawalError ?? undefined}
                />
              </div>

              <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="retirement-tax-rate">
                  Effective withdrawal tax rate (%)
                </Label>
                <Input
                  id="retirement-tax-rate"
                  type="number"
                  min={0}
                  max={100}
                  step={0.1}
                  inputMode="decimal"
                  value={fields.effectiveWithdrawalTaxRate}
                  onChange={(event) =>
                    handlePercentChange(
                      'effectiveWithdrawalTaxRate',
                      'effectiveWithdrawalTaxRate',
                      event.target.value,
                    )
                  }
                  aria-invalid={taxError !== null}
                  aria-describedby={
                    taxError !== null ? 'retirement-tax-rate-error' : undefined
                  }
                />
                <FieldError
                  id="retirement-tax-rate-error"
                  message={taxError ?? undefined}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="retirement-income-target">
                Retirement Income Target (today&apos;s dollars)
              </Label>
              <Input
                id="retirement-income-target"
                type="number"
                min={0}
                step={100}
                inputMode="decimal"
                placeholder={
                  liveDefaultTarget > 0 ? String(liveDefaultTarget) : '0'
                }
                value={fields.retirementIncomeTarget}
                onChange={(event) => handleTargetChange(event.target.value)}
                aria-invalid={targetError !== null}
                aria-describedby={
                  targetError !== null
                    ? 'retirement-income-target-error'
                    : 'retirement-income-target-help'
                }
              />
              <FieldError
                id="retirement-income-target-error"
                message={targetError ?? undefined}
              />
              <p
                id="retirement-income-target-help"
                className="text-xs font-base"
              >
                {savedTarget > 0
                  ? liveDefaultTarget > 0
                    ? `Saved target. Clear the field to use the live default from Monthly Costs: ${formatCurrency(liveDefaultTarget)}/yr.`
                    : 'Saved target. Add Monthly Costs in Setup to create a live default.'
                  : liveDefaultTarget > 0
                    ? `Using the live default from Monthly Costs: ${formatCurrency(liveDefaultTarget)}/yr.`
                    : 'Add Monthly Costs in Setup to create a live default.'}
              </p>
            </div>

            <div className="space-y-3 border-t-2 border-border pt-4">
              <div className="flex items-center gap-3">
                <Switch
                  id="include-inflation"
                  checked={snapshot.profile.includeInflation}
                  onCheckedChange={(checked) =>
                    updateProfile({ includeInflation: checked })
                  }
                />
                <Label htmlFor="include-inflation">Include inflation</Label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <Switch
                    id="include-ongoing-transfers"
                    checked={
                      eligibleTransfers.length > 0 &&
                      snapshot.profile.includeOngoingTransfers
                    }
                    disabled={eligibleTransfers.length === 0}
                    onCheckedChange={(checked) =>
                      updateProfile({ includeOngoingTransfers: checked })
                    }
                  />
                  <Label htmlFor="include-ongoing-transfers">
                    Include ongoing transfers
                  </Label>
                </div>
                <p className="text-xs font-base">
                  {eligibleTransfers.length === 0
                    ? 'Add a Transfer that touches an Investment Account to enable this.'
                    : `${eligibleTransfers.length} eligible Transfer${eligibleTransfers.length === 1 ? '' : 's'} apply monthly until retirement.`}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {projection ? (
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <CardTitle>
                <h2 className="text-xl">Portfolio projection</h2>
              </CardTitle>
              <Badge variant="neutral">Age {projection.currentAge} to 100</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid gap-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-heading">Starting Portfolio</dt>
                  <dd className="text-lg">
                    {formatCurrency(projection.startingPortfolio)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-heading">
                    At retirement (age {projection.retirementAge})
                  </dt>
                  <dd className="text-lg">
                    {formatCurrency(retirementYear?.startingPortfolio ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-heading">At age 100</dt>
                  <dd className="text-lg">
                    {formatCurrency(finalYear?.startingPortfolio ?? 0)}
                  </dd>
                </div>
              </dl>

              <dl className="grid gap-3 rounded-base border-2 border-border p-3 sm:grid-cols-3">
                <div>
                  <dt className="text-xs font-heading">
                    Gross withdrawal (age {projection.retirementAge})
                  </dt>
                  <dd className="text-lg">
                    {formatCurrency(retirementYear?.grossWithdrawal ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-heading">Withdrawal tax</dt>
                  <dd className="text-lg">
                    {formatCurrency(retirementYear?.tax ?? 0)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-heading">Net retirement income</dt>
                  <dd className="text-lg">
                    {formatCurrency(retirementYear?.netIncome ?? 0)}
                  </dd>
                </div>
              </dl>

              <ChartContainer
                config={CHART_CONFIG}
                className="aspect-[2/1] w-full"
                role="img"
                aria-label="Projected portfolio value by age"
              >
                <LineChart
                  data={chartData}
                  margin={{ top: 12, right: 16, bottom: 8, left: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="age"
                    type="number"
                    domain={[projection.currentAge, 100]}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    width={80}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(value) => formatCurrency(Number(value))}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        labelFormatter={(value) => `Age ${String(value)}`}
                        formatter={(value) =>
                          formatCurrency(Number(value))
                        }
                      />
                    }
                  />
                  <ReferenceLine
                    x={projection.retirementAge}
                    stroke="var(--foreground)"
                    strokeDasharray="4 4"
                    label={{
                      value: 'Retirement',
                      position: 'insideTopRight',
                    }}
                  />
                  {readinessMarker ? (
                    <ReferenceLine
                      y={readinessMarker.portfolio}
                      stroke="var(--chart-2)"
                      strokeDasharray="2 4"
                      label={{
                        value: formatCurrency(readinessMarker.portfolio),
                        position: 'insideTopLeft',
                      }}
                    />
                  ) : null}
                  {readinessMarker ? (
                    <ReferenceLine
                      x={readinessMarker.age}
                      stroke="var(--chart-2)"
                      strokeWidth={2}
                      strokeDasharray="2 4"
                      label={{
                        value: 'able to retire',
                        position: 'insideBottomRight',
                      }}
                    />
                  ) : null}
                  {readinessMarker ? (
                    <ReferenceDot
                      x={readinessMarker.age}
                      y={readinessMarker.portfolio}
                      r={4}
                      fill="var(--chart-2)"
                      stroke="var(--background)"
                    />
                  ) : null}
                  <Line
                    type="monotone"
                    dataKey="portfolio"
                    name="Portfolio value"
                    stroke="var(--color-portfolio)"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ChartContainer>

              <p className="text-sm">
                Effective Retirement Income Target:{' '}
                <strong>
                  {effectiveTarget > 0
                    ? `${formatCurrency(effectiveTarget)}/yr`
                    : 'Not set'}
                </strong>
              </p>

              <div className="border-t-2 border-border pt-4">
                <LongTermRatingSummary summary={summary} />
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 className="text-xl">Projection paused</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {summary.kind === 'not-enough-data' ? (
                <LongTermRatingSummary summary={summary} />
              ) : (
                <Alert variant="destructive">
                  <AlertTitle>Fix the highlighted inputs</AlertTitle>
                  <AlertDescription>
                    <p>
                      The retirement projection is hidden until every planning
                      input is valid.
                    </p>
                    {currentAgeError !== null && currentAge === null ? (
                      <p>
                        <Link
                          className="underline underline-offset-4"
                          to="/setup?section=current-age"
                        >
                          Add your current age in Setup
                        </Link>
                      </p>
                    ) : null}
                  </AlertDescription>
                </Alert>
              )}
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {inputErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
