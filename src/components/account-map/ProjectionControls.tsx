import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  MAX_PROJECTION_HORIZON_YEARS,
  MIN_PROJECTION_HORIZON_YEARS,
} from '@/domain/projection'
import { FieldError } from './formParts'

export function ProjectionControls({
  horizon,
  onHorizonChange,
  error,
  projectionError,
  hasProjection,
  showProjected,
  onShowProjectedChange,
  onRun,
}: {
  horizon: string
  onHorizonChange: (value: string) => void
  error: string | null
  projectionError: string | null
  hasProjection: boolean
  showProjected: boolean
  onShowProjectedChange: (value: boolean) => void
  onRun: () => void
}) {
  return (
    <section className="flex flex-wrap items-end gap-4 border-2 border-border bg-secondary-background p-4">
      <div className="grid gap-2">
        <Label htmlFor="projection-horizon">Horizon (years)</Label>
        <Input
          id="projection-horizon"
          className="w-32"
          type="number"
          min={MIN_PROJECTION_HORIZON_YEARS}
          max={MAX_PROJECTION_HORIZON_YEARS}
          step={1}
          inputMode="numeric"
          value={horizon}
          onChange={(event) => onHorizonChange(event.target.value)}
          aria-invalid={error !== null}
          aria-describedby={
            error !== null ? 'projection-horizon-error' : undefined
          }
        />
        <FieldError
          id="projection-horizon-error"
          message={error ?? undefined}
        />
      </div>

      <Button onClick={onRun}>Run projection</Button>

      {hasProjection ? (
        <div className="flex items-center gap-3 pb-2">
          <Switch
            id="projection-view"
            checked={showProjected}
            onCheckedChange={onShowProjectedChange}
          />
          <Label htmlFor="projection-view">Show projected values</Label>
        </div>
      ) : null}

      {projectionError !== null ? (
        <p role="alert" className="w-full text-sm font-heading text-chart-2">
          {projectionError}
        </p>
      ) : null}
    </section>
  )
}
