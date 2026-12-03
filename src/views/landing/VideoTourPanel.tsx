import { useState } from 'react'
import { Play } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { landingContent } from './landingContent'
import { toEmbedUrl } from './videoTour'

export function VideoTourPanel({
  url = landingContent.videoTourUrl,
}: {
  url?: string | null
}) {
  const embedUrl = toEmbedUrl(url)
  const [isLoaded, setIsLoaded] = useState(false)

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle>
          <h2 className="text-xl">{landingContent.tourHeading}</h2>
        </CardTitle>
        <Badge variant="neutral">
          {embedUrl === null
            ? landingContent.tourBadgeComingSoon
            : landingContent.tourBadgeClickToLoad}
        </Badge>
      </CardHeader>
      <CardContent>
        {embedUrl === null ? (
          <div className="grid gap-2 border-2 border-dashed border-border bg-secondary-background p-6 text-center">
            <p className="font-heading text-lg">
              {landingContent.tourComingSoonTitle}
            </p>
            <p>{landingContent.tourComingSoonBody}</p>
          </div>
        ) : isLoaded ? (
          <div className="aspect-video w-full overflow-hidden border-2 border-border bg-secondary-background">
            <iframe
              className="h-full w-full"
              src={embedUrl}
              title={landingContent.tourHeading}
              loading="lazy"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 border-2 border-border bg-secondary-background p-6 text-center">
            <p className="font-heading text-lg">
              {landingContent.tourPosterTitle}
            </p>
            <p>{landingContent.tourPosterBody}</p>
            <Button type="button" onClick={() => setIsLoaded(true)}>
              <Play aria-hidden="true" />
              {landingContent.tourButtonLabel}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
