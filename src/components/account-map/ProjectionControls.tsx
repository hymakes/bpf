import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  DEFAULT_PROJECTION_HORIZON_YEARS,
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
  whatIfMode,
  onWhatIfModeChange,
  hasScenarioChanges,
  onResetScenario,
  onRun,
}: {
  horizon: string
  onHorizonChange: (value: string) => void
  error: string | null
  projectionError: string | null
  hasProjection: boolean
  showProjected: boolean
  onShowProjectedChange: (value: boolean) => void
  whatIfMode: boolean
  onWhatIfModeChange: (value: boolean) => void
  hasScenarioChanges: boolean
  onResetScenario: () => void
  onRun: () => void
}) {
  return (
    <section className="space-y-4 border-2 border-border bg-secondary-background p-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="projection-horizon">Horizon (years)</Label>
            {whatIfMode ? (
              <span className="text-xs">
                Saved: {DEFAULT_PROJECTION_HORIZON_YEARS} yrs
              </span>
            ) : null}
          </div>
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

        <div className="flex items-center gap-3 pb-2">
          <Switch
            id="what-if-mode"
            checked={whatIfMode}
            onCheckedChange={onWhatIfModeChange}
          />
          <Label htmlFor="what-if-mode">What-If Mode</Label>
        </div>

        {whatIfMode ? (
          <Button type="button" variant="neutral" onClick={onResetScenario}>
            Reset scenario
          </Button>
        ) : null}
      </div>

      {whatIfMode ? (
        <Alert>
          <AlertTitle className="flex flex-wrap items-center gap-2">
            <span>What-If Mode — saved data is unchanged</span>
            {hasScenarioChanges ? (
              <Badge variant="default">
                Scenario differs from saved values
              </Badge>
            ) : (
              <Badge variant="neutral">Using saved values</Badge>
            )}
          </AlertTitle>
          <AlertDescription>
            <p>
              Edit balances, rates, Income, Transfers, Monthly Costs, and the
              horizon in the side panel, then click Run projection. Reset
              restores all real values.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      {projectionError !== null ? (
        <p role="alert" className="w-full text-sm font-heading text-chart-2">
          {projectionError}
        </p>
      ) : null}
    </section>
  )
}
