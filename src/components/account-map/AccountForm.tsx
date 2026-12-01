import { useEffect, useState, type FormEvent } from 'react'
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
import { Switch } from '@/components/ui/switch'
import {
  accountTypes,
  accountTypesById,
  DEFAULT_ACCOUNT_TYPE_ID,
} from '@/domain/accountTypes'
import { accountFieldErrors as accountRules } from '@/domain/accountMap'
import { createId } from '@/lib/id'
import type { Account } from '@/domain/types'
import {
  formatAnnualRatePercent,
  formatCurrency,
  parseAnnualRatePercent,
} from '@/lib/format'
import { DeleteButton } from './DeleteButton'
import { FieldError, MutationAlert, runMutation } from './formParts'

const accountTypeItems = accountTypes.map((type) => ({
  value: type.id,
  label: type.label,
}))

interface AccountFormErrors {
  name?: string
  balance?: string
  annualRate?: string
}

export function AccountForm({ account }: { account: Account | null }) {
  const { addAccount, updateAccount, deleteAccount } = useSnapshot()
  const [name, setName] = useState('')
  const [accountTypeId, setAccountTypeId] = useState(DEFAULT_ACCOUNT_TYPE_ID)
  const [balance, setBalance] = useState('0')
  const [annualRatePercent, setAnnualRatePercent] = useState('0')
  const [taxOnWithdrawal, setTaxOnWithdrawal] = useState(false)
  const [errors, setErrors] = useState<AccountFormErrors>({})
  const [mutationError, setMutationError] = useState<string | null>(null)

  useEffect(() => {
    setErrors({})
    setMutationError(null)
    if (account === null) {
      setName('')
      setAccountTypeId(DEFAULT_ACCOUNT_TYPE_ID)
      setBalance('0')
      setAnnualRatePercent('0')
      setTaxOnWithdrawal(accountTypesById.get(DEFAULT_ACCOUNT_TYPE_ID)?.defaultTaxOnWithdrawal ?? false)
      return
    }

    setName(account.name)
    setAccountTypeId(account.accountTypeId)
    setBalance(String(account.balance))
    setAnnualRatePercent(formatAnnualRatePercent(account.annualRate))
    setTaxOnWithdrawal(account.taxOnWithdrawal)
  }, [account])

  const selectedType = accountTypesById.get(accountTypeId)
  const taxControlRelevant = selectedType?.category === 'investment'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const parsedAnnualRate = parseAnnualRatePercent(annualRatePercent)
    const candidate: Account = {
      id: account?.id ?? createId(),
      name: name.trim(),
      accountTypeId,
      balance: Number(balance),
      annualRate: parsedAnnualRate ?? Number.NaN,
      taxOnWithdrawal,
    }

    const nextErrors: AccountFormErrors = {}
    for (const issue of accountRules(candidate)) {
      if (issue.field === 'name' || issue.field === 'balance' || issue.field === 'annualRate') {
        nextErrors[issue.field] = issue.message
      }
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setMutationError(null)
      return
    }

    const rejection = runMutation(() => {
      if (account === null) {
        addAccount(candidate)
      } else {
        updateAccount(account.id, candidate)
      }
    })
    setMutationError(rejection)
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit}>
      <div className="grid gap-2">
        <Label htmlFor="account-name">Name</Label>
        <Input
          id="account-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Checking"
          autoComplete="off"
          aria-invalid={errors.name !== undefined}
          aria-describedby={errors.name !== undefined ? 'account-name-error' : undefined}
        />
        <FieldError id="account-name-error" message={errors.name} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="account-type">Account type</Label>
        <Select
          items={accountTypeItems}
          value={accountTypeId}
          onValueChange={(value) => {
            const nextId = value ?? DEFAULT_ACCOUNT_TYPE_ID
            setAccountTypeId(nextId)
            setTaxOnWithdrawal(
              accountTypesById.get(nextId)?.defaultTaxOnWithdrawal ?? false,
            )
          }}
        >
          <SelectTrigger id="account-type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {accountTypes.map((type) => (
              <SelectItem key={type.id} value={type.id}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="account-balance">Balance</Label>
        <Input
          id="account-balance"
          type="number"
          min="0"
          step="0.01"
          value={balance}
          onChange={(event) => setBalance(event.target.value)}
          aria-invalid={errors.balance !== undefined}
          aria-describedby={errors.balance !== undefined ? 'account-balance-error' : undefined}
        />
        <FieldError id="account-balance-error" message={errors.balance} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="account-annual-rate">Annual rate (%)</Label>
        <Input
          id="account-annual-rate"
          type="number"
          step="0.1"
          value={annualRatePercent}
          onChange={(event) => setAnnualRatePercent(event.target.value)}
          aria-invalid={errors.annualRate !== undefined}
          aria-describedby={
            errors.annualRate !== undefined ? 'account-annual-rate-error' : undefined
          }
        />
        <FieldError id="account-annual-rate-error" message={errors.annualRate} />
      </div>

      <div className="grid gap-2">
        {taxControlRelevant ? (
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="account-tax">Withdrawal tax treatment</Label>
            <Switch
              id="account-tax"
              checked={taxOnWithdrawal}
              onCheckedChange={setTaxOnWithdrawal}
            />
          </div>
        ) : (
          <p className="text-sm text-foreground">
            {selectedType?.label ?? 'This type'} keeps its Withdrawal Tax
            Treatment at the type default.
          </p>
        )}
      </div>

      <MutationAlert message={mutationError} />

      <div className="flex flex-col gap-2">
        <Button type="submit">Save account</Button>
        {account !== null ? (
          <DeleteButton
            entity="account"
            title={`Delete ${account.name}?`}
            description={`The Account holds ${formatCurrency(
              account.balance,
            )}. Every Transfer connected to it is deleted too.`}
            onConfirm={() => deleteAccount(account.id)}
          />
        ) : null}
      </div>
    </form>
  )
}
