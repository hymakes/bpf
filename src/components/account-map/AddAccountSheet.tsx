import { useEffect, useState, type FormEvent } from 'react'
import { accountTypes, accountTypesById } from '@/domain/accountTypes'
import type { Account } from '@/domain/types'
import { useSnapshot } from '@/app/SnapshotContext'
import { createId } from '@/lib/id'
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

const accountTypeItems = accountTypes.map((type) => ({
  value: type.id,
  label: type.label,
}))

export function AddAccountSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { addAccount } = useSnapshot()
  const [name, setName] = useState('')
  const [accountTypeId, setAccountTypeId] = useState('cash')
  const [balance, setBalance] = useState('0')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    setName('')
    setAccountTypeId('cash')
    setBalance('0')
    setError(null)
  }, [open])

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedName = name.trim()
    const parsedBalance = Number(balance)

    if (trimmedName.length === 0) {
      setError('Give the Account a name.')
      return
    }

    if (!Number.isFinite(parsedBalance) || parsedBalance < 0) {
      setError('Balance must be zero or more.')
      return
    }

    const accountType = accountTypesById.get(accountTypeId)
    const account: Account = {
      id: createId(),
      name: trimmedName,
      accountTypeId,
      balance: parsedBalance,
      annualRate: 0,
      taxOnWithdrawal: accountType?.defaultTaxOnWithdrawal ?? false,
    }

    addAccount(account)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Add account</SheetTitle>
          <SheetDescription>
            This minimal form creates the Account. Editing and validation arrive
            in the next slice.
          </SheetDescription>
        </SheetHeader>
        <form className="flex flex-1 flex-col gap-4 px-4" onSubmit={handleSubmit}>
          <div className="grid gap-2">
            <Label htmlFor="account-name">Name</Label>
            <Input
              id="account-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Checking"
              autoComplete="off"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="account-type">Account type</Label>
            <Select
              items={accountTypeItems}
              value={accountTypeId}
              onValueChange={(value) => setAccountTypeId(value ?? 'cash')}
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
            />
          </div>

          {error ? (
            <p role="alert" className="text-sm">
              {error}
            </p>
          ) : null}

          <SheetFooter className="px-0">
            <Button type="submit">Save account</Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
