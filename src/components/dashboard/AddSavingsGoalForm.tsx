import { useState, type FormEvent } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { savingsGoalFieldErrors } from '@/domain/savingsGoals'
import type { SavingsGoal } from '@/domain/types'
import { createId } from '@/lib/id'

export function AddSavingsGoalForm() {
  const { addSavingsGoal } = useSnapshot()
  const [isOpen, setIsOpen] = useState(false)
  const [name, setName] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [currentSaved, setCurrentSaved] = useState('')
  const [targetDate, setTargetDate] = useState('')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const goal: SavingsGoal = {
      id: createId(),
      name: name.trim(),
      targetAmount: targetAmount.trim() === '' ? null : Number(targetAmount),
      currentSaved: currentSaved.trim() === '' ? 0 : Number(currentSaved),
      targetDate: targetDate === '' ? null : targetDate,
    }

    const issue = savingsGoalFieldErrors(goal)[0]
    if (issue) {
      setError(issue.message)
      return
    }

    try {
      addSavingsGoal(goal)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Something went wrong.')
      return
    }

    setName('')
    setTargetAmount('')
    setCurrentSaved('')
    setTargetDate('')
    setError(null)
  }

  return (
    <div className="grid gap-3 border-2 border-border bg-secondary-background p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading">Savings Goals</h3>
          <p className="text-sm">
            New goals join the bottom of your Priority Order.
          </p>
        </div>
        <Button
          type="button"
          variant="neutral"
          aria-expanded={isOpen}
          aria-controls="add-savings-goal-form"
          onClick={() => setIsOpen((current) => !current)}
        >
          {isOpen ? 'Close add goal form' : 'Add a Savings Goal'}
        </Button>
      </div>

      {isOpen ? (
        <form
          id="add-savings-goal-form"
          noValidate
          className="grid gap-3"
          onSubmit={handleSubmit}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="new-goal-name">Goal name</Label>
              <Input
                id="new-goal-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="New laptop"
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-goal-target">Target amount</Label>
              <Input
                id="new-goal-target"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-goal-saved">Saved so far</Label>
              <Input
                id="new-goal-saved"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={currentSaved}
                onChange={(event) => setCurrentSaved(event.target.value)}
                placeholder="0"
              />
            </div>
            <div className="grid gap-2 sm:col-span-2">
              <Label htmlFor="new-goal-date">Target date (optional)</Label>
              <Input
                id="new-goal-date"
                type="date"
                value={targetDate}
                onChange={(event) => setTargetDate(event.target.value)}
              />
            </div>
          </div>

          {error === null ? null : (
            <p role="alert" className="text-sm font-heading text-chart-2">
              {error}
            </p>
          )}

          <div>
            <Button type="submit">Add goal</Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
