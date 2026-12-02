import { useEffect, useState, type FormEvent } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  eligibleCostsFunders,
  monthlyCosts,
  resolveCostsEdge,
} from '@/domain/costs'
import {
  resolveScenarioMonthlyCosts,
  scenarioMonthlyCostsFieldErrors,
  setScenarioMonthlyCostsOverride,
  type ProjectionScenario,
} from '@/domain/projectionScenario'
import { formatMonthly } from '@/lib/format'
import { unfundedMessage } from './costsCopy'
import { DeleteButton } from './DeleteButton'
import { FieldError, MutationAlert, runMutation } from './formParts'

const NO_FUNDER = 'none'

const noFunderItem = { value: NO_FUNDER, label: 'No funding Account' }

export function CostsPanel({
  scenario = null,
  onScenarioChange,
}: {
  scenario?: ProjectionScenario | null
  onScenarioChange?: (scenario: ProjectionScenario) => void
}) {
  const {
    snapshot,
    setCostsFundingAccount,
    deleteCostsNode,
    restoreCostsNode,
  } = useSnapshot()
  const isWhatIf = scenario !== null && onScenarioChange !== undefined
  const savedCostsTotal = monthlyCosts(snapshot.budget)
  const effectiveCostsTotal = resolveScenarioMonthlyCosts(snapshot, scenario)
  const [costsInput, setCostsInput] = useState(String(effectiveCostsTotal))
  const [costsFieldError, setCostsFieldError] = useState<string | undefined>(
    undefined,
  )
  const [mutationError, setMutationError] = useState<string | null>(null)

  useEffect(() => {
    setCostsFieldError(undefined)
    setMutationError(null)
    setCostsInput(String(resolveScenarioMonthlyCosts(snapshot, scenario)))
  }, [snapshot, scenario])

  const costs = resolveCostsEdge(snapshot)
  const funders = eligibleCostsFunders(snapshot)
  const selectedFundingId = funders.some(
    (account) => account.id === snapshot.costs.fundingAccountId,
  )
    ? (snapshot.costs.fundingAccountId as string)
    : NO_FUNDER
  const items = [
    noFunderItem,
    ...funders.map((account) => ({ value: account.id, label: account.name })),
  ]

  function handleScenarioCostsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isWhatIf || !scenario || !onScenarioChange) {
      return
    }

    const parsed = Number(costsInput)
    const issues = scenarioMonthlyCostsFieldErrors(parsed)
    if (issues.length > 0) {
      setCostsFieldError(issues[0].message)
      return
    }

    setCostsFieldError(undefined)
    const rejection = runMutation(() => {
      onScenarioChange(
        setScenarioMonthlyCostsOverride(scenario, snapshot, parsed),
      )
    })
    setMutationError(rejection)
  }

  if (!snapshot.costs.included) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Costs node deleted</EmptyTitle>
          <EmptyDescription>
            Monthly Costs are excluded from projections until you restore the
            Costs node.
          </EmptyDescription>
        </EmptyHeader>
        {!isWhatIf ? (
          <EmptyContent>
            <Button
              type="button"
              onClick={() => {
                setMutationError(null)
                setMutationError(runMutation(restoreCostsNode))
              }}
            >
              Restore Costs node
            </Button>
          </EmptyContent>
        ) : null}
      </Empty>
    )
  }

  return (
    <div className="grid gap-4">
      {isWhatIf ? (
        <form noValidate className="grid gap-3" onSubmit={handleScenarioCostsSubmit}>
          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="costs-monthly-amount">Monthly Costs</Label>
              <span className="text-xs">
                Saved: {formatMonthly(savedCostsTotal)}
              </span>
            </div>
            <Input
              id="costs-monthly-amount"
              type="number"
              min="0"
              step="0.01"
              value={costsInput}
              onChange={(event) => setCostsInput(event.target.value)}
              aria-invalid={costsFieldError !== undefined}
              aria-describedby={
                costsFieldError !== undefined
                  ? 'costs-monthly-amount-error'
                  : undefined
              }
            />
            <FieldError
              id="costs-monthly-amount-error"
              message={costsFieldError}
            />
          </div>
          <Button type="submit">Apply to scenario</Button>
        </form>
      ) : (
        <section className="grid gap-1">
          <h3 className="font-heading text-sm">Monthly Costs</h3>
          <p className="font-heading text-lg">
            {formatMonthly(savedCostsTotal)}
          </p>
          <p className="text-sm">
            The Costs edge is derived from the budget and always matches this
            amount.
          </p>
        </section>
      )}

      {!costs.exists ? (
        <Alert variant="destructive">
          <AlertTitle>Costs is unfunded</AlertTitle>
          <AlertDescription>
            <p>{unfundedMessage(costs.reason)}</p>
          </AlertDescription>
        </Alert>
      ) : null}

      {funders.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No cash Account to fund Costs</EmptyTitle>
            <EmptyDescription>
              Add a cash or savings Account before choosing a Costs Funding
              Account. Investment Accounts cannot fund Costs.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-2">
          <Label htmlFor="costs-funding-account">Costs Funding Account</Label>
          <Select
            items={items}
            value={selectedFundingId}
            disabled={isWhatIf}
            onValueChange={(value) => {
              setMutationError(null)
              setMutationError(
                runMutation(() =>
                  setCostsFundingAccount(
                    value === NO_FUNDER ? null : (value ?? null),
                  ),
                ),
              )
            }}
          >
            <SelectTrigger
              id="costs-funding-account"
              aria-label="Costs Funding Account"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-sm">
            Only cash and savings Accounts can fund Costs. Investment Accounts
            are excluded.
          </p>
        </div>
      )}

      <MutationAlert message={mutationError} />

      {!isWhatIf ? (
        <DeleteButton
          entity="Costs node"
          title="Delete the Costs node?"
          description="Monthly Costs will be excluded from projections until you restore the Costs node. Your budget is kept."
          onConfirm={() => {
            setMutationError(null)
            setMutationError(runMutation(deleteCostsNode))
          }}
        />
      ) : null}
    </div>
  )
}
