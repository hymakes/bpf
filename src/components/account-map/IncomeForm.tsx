import { useEffect, useState, type FormEvent } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getIncomeOverage,
  incomeFieldErrors,
} from '@/domain/accountMap'
import {
  resolveScenarioIncome,
  scenarioIncomeFieldErrors,
  setScenarioIncomeOverride,
  type ProjectionScenario,
} from '@/domain/projectionScenario'
import { createId } from '@/lib/id'
import type { Income } from '@/domain/types'
import { formatMonthly } from '@/lib/format'
import { DeleteButton } from './DeleteButton'
import { FieldError, MutationAlert, runMutation } from './formParts'

interface IncomeFormErrors {
  name?: string
  monthlyAmount?: string
}

export function IncomeForm({
  income,
  scenario = null,
  onScenarioChange,
}: {
  income: Income | null
  scenario?: ProjectionScenario | null
  onScenarioChange?: (scenario: ProjectionScenario) => void
}) {
  const { snapshot, addIncome, updateIncome, deleteIncome } = useSnapshot()
  const isWhatIf = scenario !== null && onScenarioChange !== undefined
  const [name, setName] = useState('')
  const [monthlyAmount, setMonthlyAmount] = useState('0')
  const [errors, setErrors] = useState<IncomeFormErrors>({})
  const [mutationError, setMutationError] = useState<string | null>(null)

  useEffect(() => {
    setErrors({})
    setMutationError(null)
    if (!income) {
      setName('')
      setMonthlyAmount('0')
      return
    }
    const effective = resolveScenarioIncome(income, scenario)
    setName(income.name)
    setMonthlyAmount(String(effective.monthlyAmount))
  }, [income, scenario])

  if (isWhatIf && income === null) {
    return (
      <p className="text-sm">
        Select an existing Income below to edit its What-If monthly amount.
      </p>
    )
  }

  const overage = income ? getIncomeOverage(snapshot, income.id) : null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isWhatIf && income !== null && scenario !== null && onScenarioChange) {
      const amount = Number(monthlyAmount)
      const nextErrors: IncomeFormErrors = {}
      for (const issue of scenarioIncomeFieldErrors(
        snapshot,
        income.id,
        amount,
      )) {
        if (issue.field === 'monthlyAmount') {
          nextErrors.monthlyAmount = issue.message
        }
      }
      setErrors(nextErrors)
      if (Object.keys(nextErrors).length > 0) {
        setMutationError(null)
        return
      }

      const rejection = runMutation(() => {
        onScenarioChange(
          setScenarioIncomeOverride(scenario, snapshot, income.id, amount),
        )
      })
      setMutationError(rejection)
      return
    }

    const candidate: Income = {
      id: income?.id ?? createId(),
      name: name.trim(),
      monthlyAmount: Number(monthlyAmount),
    }

    const nextErrors: IncomeFormErrors = {}
    for (const issue of incomeFieldErrors(candidate)) {
      if (issue.field === 'name' || issue.field === 'monthlyAmount') {
        nextErrors[issue.field] = issue.message
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setMutationError(null)
      return
    }

    const rejection = runMutation(() => {
      if (income === null) {
        addIncome(candidate)
      } else {
        updateIncome(income.id, candidate)
      }
    })
    setMutationError(rejection)
  }

  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="income-name">Name</Label>
        <Input
          id="income-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Paycheck"
          autoComplete="off"
          disabled={isWhatIf}
          aria-invalid={errors.name !== undefined}
          aria-describedby={
            errors.name !== undefined ? 'income-name-error' : undefined
          }
        />
        <FieldError id="income-name-error" message={errors.name} />
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="income-monthly-amount">Monthly amount</Label>
          {isWhatIf && income !== null ? (
            <span className="text-xs">
              Saved: {formatMonthly(income.monthlyAmount)}
            </span>
          ) : null}
        </div>
        <Input
          id="income-monthly-amount"
          type="number"
          min="0"
          step="0.01"
          value={monthlyAmount}
          onChange={(event) => setMonthlyAmount(event.target.value)}
          aria-invalid={errors.monthlyAmount !== undefined}
          aria-describedby={
            errors.monthlyAmount !== undefined
              ? 'income-monthly-amount-error'
              : undefined
          }
        />
        <FieldError
          id="income-monthly-amount-error"
          message={errors.monthlyAmount}
        />
      </div>

      {overage !== null && income !== null ? (
        <Alert variant="destructive">
          <AlertTitle>
            {income.name} is over-allocated by {formatMonthly(overage)}
          </AlertTitle>
          <AlertDescription>
            <p>
              Its outgoing Transfers exceed its monthly amount. The projection
              still uses the Transfer amounts as entered.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      <MutationAlert message={mutationError} />

      <div className="flex flex-col gap-2">
        <Button type="submit">
          {isWhatIf ? 'Apply to scenario' : 'Save income'}
        </Button>
        {!isWhatIf && income !== null ? (
          <DeleteButton
            entity="income"
            title={`Delete ${income.name}?`}
            description="Every Transfer funded by this Income is deleted too."
            onConfirm={() => deleteIncome(income.id)}
          />
        ) : null}
      </div>
    </form>
  )
}
