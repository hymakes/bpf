import { useNavigate } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function LandingView() {
  const { hasSavedPlan } = useSnapshot()
  const navigate = useNavigate()

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        <Badge variant="neutral">Local-first planning</Badge>
        <h1 className="mt-4 text-4xl leading-tight md:text-5xl">
          Plan your money like a blueprint
        </h1>
        <p className="mt-4 text-lg">
          See where your income goes, how your cash reserve covers the short
          term, and when your investments can carry retirement. Everything stays
          in this browser.
        </p>
        <Button
          className="mt-6"
          onClick={() => navigate(hasSavedPlan ? '/dashboard' : '/setup')}
        >
          Start planning
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: 'Map the flow',
            body: 'Income, accounts, and costs become one directed graph.',
          },
          {
            title: 'Cover the short term',
            body: 'Track an emergency target and savings goals against cash.',
          },
          {
            title: 'Look ahead',
            body: 'Project investment growth and a retirement drawdown.',
          },
        ].map((feature) => (
          <Card key={feature.title}>
            <CardHeader>
              <CardTitle>
                <h2 className="text-xl">{feature.title}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>{feature.body}</CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>
            <h2 className="text-xl">Video tour</h2>
          </CardTitle>
          <Badge>Placeholder</Badge>
        </CardHeader>
        <CardContent>
          A guided video tour is coming soon. Nothing loads automatically.
        </CardContent>
      </Card>
    </div>
  )
}
