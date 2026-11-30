import { useNavigate } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function SetupView() {
  const { completeSetupSkip } = useSnapshot()
  const navigate = useNavigate()

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Badge variant="neutral">Placeholder</Badge>
        <h1 className="mt-3 text-3xl">Guided setup</h1>
        <p className="mt-3">
          The full questionnaire arrives in the next slice. Skipping now keeps
          the neutral defaults, marks the plan as reviewed today, and opens the
          dashboard.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-xl">Start with neutral defaults</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p>
            No accounts, no savings goals, and zero in every budget category.
            You can add them from the dashboard and account map.
          </p>
          <Button
            onClick={() => {
              completeSetupSkip()
              navigate('/dashboard')
            }}
          >
            Skip setup
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
