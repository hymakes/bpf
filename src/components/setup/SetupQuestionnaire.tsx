import { useState, type ComponentProps, type FormEvent } from 'react'
import {
  createEmptySetupStatuses,
  readSetupAnswers,
  SETUP_SECTIONS,
  type SetupSection,
  type SetupSectionStatuses,
} from '@/app/setupForm'
import { accountTypes, DEFAULT_ACCOUNT_TYPE_ID } from '@/domain/accountTypes'
import { BUDGET_CATEGORIES } from '@/domain/budget'
import { getAgeError, type SetupAnswers } from '@/domain/setup'
import type { Snapshot } from '@/domain/types'
import { createId } from '@/lib/id'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from '@/components/ui/questionnaire'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface GoalRow {
  id: string
  name: string
  targetAmount: string
  currentSaved: string
  targetDate: string
}

interface AccountRow {
  id: string
  name: string
  accountTypeId: string
  balance: string
}

const accountTypeItems = accountTypes.map((type) => ({
  value: type.id,
  label: type.label,
}))

const questionnaireItems = SETUP_SECTIONS.map((name) => ({ name }))

export function SetupQuestionnaire({
  snapshot,
  defaultItem,
  onComplete,
}: {
  snapshot: Snapshot
  defaultItem: string
  onComplete: (answers: SetupAnswers) => void
}) {
  const [goals, setGoals] = useState<GoalRow[]>(() =>
    snapshot.savingsGoals.map((goal) => ({
      id: goal.id,
      name: goal.name,
      targetAmount:
        goal.targetAmount === null ? '' : String(goal.targetAmount),
      currentSaved: String(goal.currentSaved),
      targetDate: goal.targetDate ?? '',
    })),
  )
  const [accounts, setAccounts] = useState<AccountRow[]>(() =>
    snapshot.accounts.map((account) => ({
      id: account.id,
      name: account.name,
      accountTypeId: account.accountTypeId,
      balance: String(account.balance),
    })),
  )
  const [statuses, setStatuses] = useState<SetupSectionStatuses>(
    createEmptySetupStatuses,
  )
  const [currentAgeTouched, setCurrentAgeTouched] = useState(false)
  const [currentAgeValue, setCurrentAgeValue] = useState(
    snapshot.profile.currentAge === null
      ? ''
      : String(snapshot.profile.currentAge),
  )
  const [retirementAgeValue, setRetirementAgeValue] = useState(
    String(snapshot.profile.retirementAge),
  )
  const currentAgeError = getAgeError(currentAgeValue)
  const retirementAgeError = getAgeError(retirementAgeValue)

  function setStatus(section: SetupSection, status: SetupSectionStatuses[SetupSection]) {
    setStatuses((current) =>
      current[section] === status
        ? current
        : { ...current, [section]: status },
    )
  }

  function markAnswered(section: SetupSection) {
    setStatus(section, 'answered')
  }

  function addGoal() {
    setGoals((current) => [
      ...current,
      {
        id: createId(),
        name: '',
        targetAmount: '',
        currentSaved: '',
        targetDate: '',
      },
    ])
    markAnswered('savingsGoals')
  }

  function addAccount() {
    setAccounts((current) => [
      ...current,
      {
        id: createId(),
        name: '',
        accountTypeId: DEFAULT_ACCOUNT_TYPE_ID,
        balance: '',
      },
    ])
    markAnswered('accounts')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    onComplete(
      readSetupAnswers({
        formData: new FormData(event.currentTarget),
        statuses,
        currentAgeTouched,
        baseSnapshot: snapshot,
        goalIds: goals.map((goal) => goal.id),
        accountIds: accounts.map((account) => account.id),
      }),
    )
  }

  return (
    <Questionnaire
      items={questionnaireItems}
      defaultItem={defaultItem}
      onSubmit={handleSubmit}
    >
      <QuestionnaireProgress />

      <QuestionnaireItem
        name="currentAge"
        multiple
        invalid={currentAgeError !== null}
        onStatusChange={(status) => setStatus('currentAge', status)}
      >
        <QuestionnaireTitle>Current age</QuestionnaireTitle>
        <QuestionnaireDescription>
          Used to project retirement. Skip this question to keep the saved age.
          Clear the field to add an “Add current age” dashboard task.
        </QuestionnaireDescription>
        <div className="grid max-w-xs gap-2">
          <Label htmlFor="setup-current-age">Current age</Label>
          <QuestionnaireInput
            id="setup-current-age"
            type="number"
            min="18"
            max="99"
            step="1"
            value={currentAgeValue}
            onChange={(event) => {
              setCurrentAgeTouched(true)
              setCurrentAgeValue(event.target.value)
            }}
          />
          {currentAgeError ? (
            <QuestionnaireError>{currentAgeError}</QuestionnaireError>
          ) : null}
        </div>
        <AnsweredMarker name="currentAge" />
        <StepActions skipDisabled={currentAgeError !== null} />
      </QuestionnaireItem>

      <QuestionnaireItem
        name="retirementAge"
        multiple
        invalid={retirementAgeError !== null}
        onStatusChange={(status) => setStatus('retirementAge', status)}
      >
        <QuestionnaireTitle>Retirement age</QuestionnaireTitle>
        <QuestionnaireDescription>
          The age you want to compare against your projected portfolio.
        </QuestionnaireDescription>
        <div className="grid max-w-xs gap-2">
          <Label htmlFor="setup-retirement-age">Retirement age</Label>
          <QuestionnaireInput
            id="setup-retirement-age"
            type="number"
            min="18"
            max="99"
            step="1"
            value={retirementAgeValue}
            onChange={(event) => setRetirementAgeValue(event.target.value)}
          />
          {retirementAgeError ? (
            <QuestionnaireError>{retirementAgeError}</QuestionnaireError>
          ) : null}
        </div>
        <AnsweredMarker name="retirementAge" />
        <StepActions skipDisabled={retirementAgeError !== null} />
      </QuestionnaireItem>

      <QuestionnaireItem
        name="budget"
        multiple
        onStatusChange={(status) => setStatus('budget', status)}
      >
        <QuestionnaireTitle>Monthly budget</QuestionnaireTitle>
        <QuestionnaireDescription>
          Enter your usual monthly costs. Use zero for anything that does not
          apply.
        </QuestionnaireDescription>
        <div className="grid gap-4 sm:grid-cols-2">
          {BUDGET_CATEGORIES.map((category) => (
            <div key={category.key} className="grid gap-2">
              <Label htmlFor={`setup-budget-${category.key}`}>
                {category.label}
              </Label>
              <Input
                id={`setup-budget-${category.key}`}
                name={`budget.${category.key}`}
                type="number"
                min="0"
                step="0.01"
                defaultValue={snapshot.budget[category.key]}
                onChange={() => markAnswered('budget')}
              />
            </div>
          ))}
        </div>
        <AnsweredMarker name="budget" />
        <StepActions />
      </QuestionnaireItem>

      <QuestionnaireItem
        name="savingsGoals"
        multiple
        onStatusChange={(status) => setStatus('savingsGoals', status)}
      >
        <QuestionnaireTitle>Savings goals</QuestionnaireTitle>
        <QuestionnaireDescription>
          Add as many short-term goals as you like. A goal without a target
          amount becomes a dashboard task.
        </QuestionnaireDescription>
        <div className="space-y-4">
          {goals.map((goal, index) => (
            <div
              key={goal.id}
              className="space-y-3 border-2 border-border bg-secondary-background p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-heading">Goal {index + 1}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="neutral"
                  onClick={() => {
                    setGoals((current) =>
                      current.filter((item) => item.id !== goal.id),
                    )
                    markAnswered('savingsGoals')
                  }}
                >
                  Remove goal
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor={`setup-goal-${goal.id}-name`}>
                    Goal name
                  </Label>
                  <Input
                    id={`setup-goal-${goal.id}-name`}
                    name={`goal.${goal.id}.name`}
                    defaultValue={goal.name}
                    onChange={() => markAnswered('savingsGoals')}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`setup-goal-${goal.id}-target`}>
                    Target amount
                  </Label>
                  <Input
                    id={`setup-goal-${goal.id}-target`}
                    name={`goal.${goal.id}.targetAmount`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={goal.targetAmount}
                    onChange={() => markAnswered('savingsGoals')}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`setup-goal-${goal.id}-saved`}>
                    Saved so far
                  </Label>
                  <Input
                    id={`setup-goal-${goal.id}-saved`}
                    name={`goal.${goal.id}.currentSaved`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={goal.currentSaved}
                    onChange={() => markAnswered('savingsGoals')}
                  />
                </div>
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor={`setup-goal-${goal.id}-date`}>
                    Target date (optional)
                  </Label>
                  <Input
                    id={`setup-goal-${goal.id}-date`}
                    name={`goal.${goal.id}.targetDate`}
                    type="date"
                    defaultValue={goal.targetDate}
                    onChange={() => markAnswered('savingsGoals')}
                  />
                </div>
              </div>
            </div>
          ))}
          <Button type="button" variant="neutral" onClick={addGoal}>
            Add Savings Goal
          </Button>
        </div>
        <AnsweredMarker name="savingsGoals" />
        <StepActions />
      </QuestionnaireItem>

      <QuestionnaireItem
        name="accounts"
        multiple
        onStatusChange={(status) => setStatus('accounts', status)}
      >
        <QuestionnaireTitle>Accounts</QuestionnaireTitle>
        <QuestionnaireDescription>
          Add the Accounts you want to include. Account Types come from the
          saved JSON configuration.
        </QuestionnaireDescription>
        <div className="space-y-4">
          {accounts.map((account, index) => (
            <div
              key={account.id}
              className="space-y-3 border-2 border-border bg-secondary-background p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="font-heading">Account {index + 1}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="neutral"
                  onClick={() => {
                    setAccounts((current) =>
                      current.filter((item) => item.id !== account.id),
                    )
                    markAnswered('accounts')
                  }}
                >
                  Remove account
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor={`setup-account-${account.id}-name`}>
                    Account name
                  </Label>
                  <Input
                    id={`setup-account-${account.id}-name`}
                    name={`account.${account.id}.name`}
                    defaultValue={account.name}
                    onChange={() => markAnswered('accounts')}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`setup-account-${account.id}-type`}>
                    Account Type
                  </Label>
                  <Select
                    items={accountTypeItems}
                    name={`account.${account.id}.accountTypeId`}
                    value={account.accountTypeId}
                    onValueChange={(value) => {
                      setAccounts((current) =>
                        current.map((item) =>
                          item.id === account.id
                            ? {
                                ...item,
                                accountTypeId:
                                  value ?? DEFAULT_ACCOUNT_TYPE_ID,
                              }
                            : item,
                        ),
                      )
                      markAnswered('accounts')
                    }}
                  >
                    <SelectTrigger
                      id={`setup-account-${account.id}-type`}
                      className="w-full"
                    >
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
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor={`setup-account-${account.id}-balance`}>
                    Balance
                  </Label>
                  <Input
                    id={`setup-account-${account.id}-balance`}
                    name={`account.${account.id}.balance`}
                    type="number"
                    min="0"
                    step="0.01"
                    defaultValue={account.balance}
                    onChange={() => markAnswered('accounts')}
                  />
                </div>
              </div>
            </div>
          ))}
          <Button type="button" variant="neutral" onClick={addAccount}>
            Add Account
          </Button>
        </div>
        <AnsweredMarker name="accounts" />
        <StepActions />
      </QuestionnaireItem>

      <QuestionnaireItem
        name="review"
        multiple
        onStatusChange={(status) => setStatus('review', status)}
      >
        <QuestionnaireTitle>Review and finish</QuestionnaireTitle>
        <QuestionnaireDescription>
          Set your Emergency Target, then finish setup. Finishing records
          today&apos;s monthly review.
        </QuestionnaireDescription>
        <div className="grid max-w-xs gap-2">
          <Label htmlFor="setup-emergency-target">
            Emergency Target (months)
          </Label>
          <Input
            id="setup-emergency-target"
            name="emergencyTargetMonths"
            type="number"
            min="0"
            step="0.5"
            defaultValue={snapshot.profile.emergencyTargetMonths}
            onChange={() => markAnswered('review')}
          />
        </div>
        <AnsweredMarker name="review" />
        <Alert>
          <AlertTitle>You can reopen setup any time</AlertTitle>
          <AlertDescription>
            Skipped questions keep their saved or neutral values, and incomplete
            items appear as tasks on the dashboard.
          </AlertDescription>
        </Alert>
        <StepActions final />
      </QuestionnaireItem>
    </Questionnaire>
  )
}

function AnsweredMarker({ name }: { name: string }) {
  const markerProps = {
    name: `__present.${name}`,
  } as unknown as ComponentProps<typeof QuestionnaireInput>

  return (
    <QuestionnaireInput
      {...markerProps}
      type="text"
      defaultValue="present"
      aria-hidden="true"
      tabIndex={-1}
      className="hidden"
    />
  )
}

function StepActions({
  final = false,
  skipDisabled = false,
}: {
  final?: boolean
  skipDisabled?: boolean
}) {
  return (
    <QuestionnaireActions>
      <QuestionnairePrevious />
      <QuestionnaireSkip disabled={skipDisabled} />
      {final ? (
        <QuestionnaireSubmit>Finish setup</QuestionnaireSubmit>
      ) : (
        <QuestionnaireNext />
      )}
    </QuestionnaireActions>
  )
}
