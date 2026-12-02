import { useNavigate, useSearchParams } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { SetupQuestionnaire } from '@/components/setup/SetupQuestionnaire'
import { Badge } from '@/components/ui/badge'
import { applySetupAnswers } from '@/domain/setup'

const sectionItems: Record<string, string> = {
  'current-age': 'currentAge',
  'retirement-age': 'retirementAge',
  budget: 'budget',
  'monthly-costs': 'budget',
  'savings-goals': 'savingsGoals',
  accounts: 'accounts',
  review: 'review',
}

export function SetupView() {
  const { snapshot, completeSetup } = useSnapshot()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const section = searchParams.get('section')
  const defaultItem =
    (section ? sectionItems[section] : undefined) ?? 'currentAge'

  function finishSetup(answers: Parameters<typeof applySetupAnswers>[1]) {
    completeSetup(applySetupAnswers(snapshot, answers))
    navigate('/dashboard')
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Badge variant="neutral">Every question is optional</Badge>
        <h1 className="mt-3 text-3xl">Guided setup</h1>
        <p className="mt-3 max-w-2xl">
          Add as much detail as you want now. Skipped questions keep their saved
          or neutral values, and you can reopen setup from the dashboard.
        </p>
      </div>

      <SetupQuestionnaire
        snapshot={snapshot}
        defaultItem={defaultItem}
        onComplete={finishSetup}
      />
    </div>
  )
}
