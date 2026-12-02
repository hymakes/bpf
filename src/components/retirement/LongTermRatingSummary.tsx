import { Link } from 'react-router-dom'
import {
  ableToRetireLabel,
  LONG_TERM_RATING_LABELS,
  NOT_ENOUGH_DATA_LABEL,
  readinessLabel,
  type RetirementSummary,
} from '@/app/retirementViewModel'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

export function LongTermRatingSummary({
  summary,
  showRatingLabel = true,
}: {
  summary: RetirementSummary
  showRatingLabel?: boolean
}) {
  if (summary.kind === 'suppressed') {
    return null
  }

  if (summary.kind === 'not-enough-data') {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {showRatingLabel ? (
            <p className="text-xs font-heading">Long-Term Rating</p>
          ) : null}
          <Badge variant="neutral">{NOT_ENOUGH_DATA_LABEL}</Badge>
        </div>
        <Alert>
          <AlertTitle>This rating needs more data</AlertTitle>
          <AlertDescription>
            <p>
              Add the missing input to calculate Retirement Readiness and the
              Long-Term Rating.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              {summary.missingInputs.map((input) => (
                <li key={input.id}>
                  <Link
                    className="underline underline-offset-4"
                    to={input.href}
                  >
                    {input.label}
                  </Link>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div>
        <p className="text-xs font-heading">Retirement Readiness</p>
        <p className="mt-1 text-lg">{readinessLabel(summary.readiness)}</p>
      </div>
      <div>
        {showRatingLabel ? (
          <p className="text-xs font-heading">Long-Term Rating</p>
        ) : null}
        <div className={showRatingLabel ? 'mt-1' : undefined}>
          <Badge
            variant={summary.rating === 'at-risk' ? 'destructive' : 'neutral'}
          >
            {LONG_TERM_RATING_LABELS[summary.rating]}
          </Badge>
        </div>
      </div>
      <p className="text-sm sm:col-span-2">
        {ableToRetireLabel(summary.ableToRetireAge)}
      </p>
    </div>
  )
}
