import { ArrowRight } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { loadSnapshot } from '@/data/storage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { landingContent } from './landingContent'
import { VideoTourPanel } from './VideoTourPanel'

export function LandingView({
  videoTourUrl = landingContent.videoTourUrl,
}: {
  videoTourUrl?: string | null
} = {}) {
  const navigate = useNavigate()

  function handleStart() {
    const result = loadSnapshot()
    navigate(result.status === 'ok' ? '/dashboard' : '/setup')
  }

  return (
    <div className="space-y-12">
      <section className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="neutral">{landingContent.productName}</Badge>
          <Badge>{landingContent.eyebrow}</Badge>
        </div>
        <h1 className="mt-4 text-4xl leading-tight md:text-5xl">
          {landingContent.heroHeading}
        </h1>
        <p className="mt-4 text-lg">{landingContent.valueStatement}</p>
        <Button className="mt-6" size="lg" onClick={handleStart}>
          {landingContent.ctaLabel}
          <ArrowRight aria-hidden="true" />
        </Button>
      </section>

      <section aria-labelledby="landing-features" className="space-y-4">
        <h2 id="landing-features" className="text-2xl">
          {landingContent.featuresHeading}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {landingContent.features.map((feature) => (
            <Card key={feature.title}>
              <CardHeader>
                <CardTitle>
                  <h3 className="text-xl">{feature.title}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent>{feature.body}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="landing-reasons" className="space-y-4">
        <h2 id="landing-reasons" className="text-2xl">
          {landingContent.reasonsHeading}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {landingContent.reasons.map((reason, index) => (
            <Card key={reason.title}>
              <CardHeader>
                <CardTitle className="flex items-center gap-3">
                  <Badge>{String(index + 1).padStart(2, '0')}</Badge>
                  <h3 className="text-xl">{reason.title}</h3>
                </CardTitle>
              </CardHeader>
              <CardContent>{reason.body}</CardContent>
            </Card>
          ))}
        </div>
      </section>

      <VideoTourPanel url={videoTourUrl} />
    </div>
  )
}
