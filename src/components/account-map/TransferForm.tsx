import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { transferFieldErrors } from '@/domain/accountMap'
import {
  resolveScenarioTransfer,
  scenarioTransferFieldErrors,
  setScenarioTransferOverride,
  type ProjectionScenario,
} from '@/domain/projectionScenario'
import type { Transfer, TransferEndpoint } from '@/domain/types'
import { formatMonthly } from '@/lib/format'
import { createId } from '@/lib/id'
import { DeleteButton } from './DeleteButton'
import { FieldError, MutationAlert, runMutation } from './formParts'

interface EndpointOption {
  value: string
  label: string
  endpoint: TransferEndpoint
}

interface TransferFormErrors {
  source?: string
  destination?: string
  monthlyAmount?: string
}

function endpointKey(endpoint: TransferEndpoint): string | null {
  if (endpoint.kind === 'costs') {
    return null
  }
  return `${endpoint.kind}:${endpoint.id}`
}

function keyToEndpoint(key: string): TransferEndpoint {
  const [kind, id] = key.split(':')
  return kind === 'income'
    ? { kind: 'income', id }
    : { kind: 'account', id }
}

export function TransferForm({
  transfer,
  scenario = null,
  onScenarioChange,
}: {
  transfer: Transfer | null
  scenario?: ProjectionScenario | null
  onScenarioChange?: (scenario: ProjectionScenario) => void
}) {
  const { snapshot, addTransfer, updateTransfer, deleteTransfer } =
    useSnapshot()
  const isWhatIf = scenario !== null && onScenarioChange !== undefined
  const [sourceKey, setSourceKey] = useState('')
  const [destinationKey, setDestinationKey] = useState('')
  const [monthlyAmount, setMonthlyAmount] = useState('')
  const [errors, setErrors] = useState<TransferFormErrors>({})
  const [mutationError, setMutationError] = useState<string | null>(null)

  const sourceOptions = useMemo<EndpointOption[]>(
    () => [
      ...snapshot.incomes.map((income) => ({
        value: `income:${income.id}`,
        label: `Income: ${income.name}`,
        endpoint: { kind: 'income', id: income.id } as TransferEndpoint,
      })),
      ...snapshot.accounts.map((account) => ({
        value: `account:${account.id}`,
        label: `Account: ${account.name}`,
        endpoint: { kind: 'account', id: account.id } as TransferEndpoint,
      })),
    ],
    [snapshot.incomes, snapshot.accounts],
  )

  // Transfers only ever target Accounts; Income cannot be a destination.
  const destinationOptions = useMemo<EndpointOption[]>(
    () =>
      snapshot.accounts.map((account) => ({
        value: `account:${account.id}`,
        label: `Account: ${account.name}`,
        endpoint: { kind: 'account', id: account.id } as TransferEndpoint,
      })),
    [snapshot.accounts],
  )

  useEffect(() => {
    setErrors({})
    setMutationError(null)

    if (transfer !== null) {
      const effective = resolveScenarioTransfer(transfer, scenario)
      setSourceKey(endpointKey(transfer.source) ?? '')
      setDestinationKey(endpointKey(transfer.destination) ?? '')
      setMonthlyAmount(String(effective.monthlyAmount))
      return
    }

    setSourceKey(
      sourceOptions.find((option) => option.endpoint.kind === 'income')
        ?.value ?? '',
    )
    setDestinationKey(destinationOptions[0]?.value ?? '')
    setMonthlyAmount('')
  }, [transfer, scenario, sourceOptions, destinationOptions])

  if (isWhatIf && transfer === null) {
    return (
      <p className="text-sm">
        Select an existing Transfer below to edit its What-If monthly amount.
      </p>
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (
      isWhatIf &&
      transfer !== null &&
      scenario !== null &&
      onScenarioChange
    ) {
      const amount = Number(monthlyAmount)
      const nextErrors: TransferFormErrors = {}
      for (const issue of scenarioTransferFieldErrors(
        snapshot,
        transfer.id,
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
          setScenarioTransferOverride(scenario, snapshot, transfer.id, amount),
        )
      })
      setMutationError(rejection)
      return
    }

    const nextErrors: TransferFormErrors = {}
    if (sourceKey.length === 0) {
      nextErrors.source = 'Pick a source.'
    }
    if (destinationKey.length === 0) {
      nextErrors.destination = 'Pick a destination Account.'
    }

    const candidate: Transfer = {
      id: transfer?.id ?? createId(),
      source:
        sourceKey.length > 0
          ? keyToEndpoint(sourceKey)
          : { kind: 'costs' },
      destination:
        destinationKey.length > 0
          ? keyToEndpoint(destinationKey)
          : { kind: 'costs' },
      monthlyAmount: Number(monthlyAmount),
    }

    for (const issue of transferFieldErrors(snapshot, candidate)) {
      if (
        issue.field === 'source' ||
        issue.field === 'destination' ||
        issue.field === 'monthlyAmount'
      ) {
        nextErrors[issue.field] = nextErrors[issue.field] ?? issue.message
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setMutationError(null)
      return
    }

    const rejection = runMutation(() => {
      if (transfer === null) {
        addTransfer(candidate)
      } else {
        updateTransfer(transfer.id, candidate)
      }
    })
    setMutationError(rejection)
  }

  const sourceItems = sourceOptions.map((option) => ({
    value: option.value,
    label: option.label,
  }))
  const destinationItems = destinationOptions.map((option) => ({
    value: option.value,
    label: option.label,
  }))

  return (
    <form noValidate className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="transfer-source">From</Label>
        <Select
          items={sourceItems}
          value={sourceKey}
          disabled={isWhatIf}
          onValueChange={(value) => setSourceKey(value ?? '')}
        >
          <SelectTrigger id="transfer-source" aria-label="From">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sourceOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError id="transfer-source-error" message={errors.source} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="transfer-destination">To</Label>
        <Select
          items={destinationItems}
          value={destinationKey}
          disabled={isWhatIf}
          onValueChange={(value) => setDestinationKey(value ?? '')}
        >
          <SelectTrigger id="transfer-destination" aria-label="To">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {destinationOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError
          id="transfer-destination-error"
          message={errors.destination}
        />
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="transfer-monthly-amount">Monthly amount</Label>
          {isWhatIf && transfer !== null ? (
            <span className="text-xs">
              Saved: {formatMonthly(transfer.monthlyAmount)}
            </span>
          ) : null}
        </div>
        <Input
          id="transfer-monthly-amount"
          type="number"
          min="0"
          step="0.01"
          value={monthlyAmount}
          onChange={(event) => setMonthlyAmount(event.target.value)}
          aria-invalid={errors.monthlyAmount !== undefined}
          aria-describedby={
            errors.monthlyAmount !== undefined
              ? 'transfer-monthly-amount-error'
              : undefined
          }
        />
        <FieldError
          id="transfer-monthly-amount-error"
          message={errors.monthlyAmount}
        />
      </div>

      <MutationAlert message={mutationError} />

      <div className="flex flex-col gap-2">
        <Button type="submit">
          {isWhatIf ? 'Apply to scenario' : 'Save transfer'}
        </Button>
        {!isWhatIf && transfer !== null ? (
          <DeleteButton
            entity="transfer"
            title="Delete this Transfer?"
            description="The Account or Income at each end is kept."
            onConfirm={() => deleteTransfer(transfer.id)}
          />
        ) : null}
      </div>
    </form>
  )
}
