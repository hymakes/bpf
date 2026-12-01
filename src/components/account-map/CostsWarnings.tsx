import { useEffect, useState } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { resolveCostsEdge } from '@/domain/costs'
import { formatMonthly } from '@/lib/format'
import { unfundedMessage } from './costsCopy'

/**
 * The map-level Costs warnings. Dismissal is session-only and only applies to
 * the deleted-node warning: the unfunded warning always stays visible until a
 * funder is chosen.
 */
export function CostsWarnings({
  onChooseFundingAccount,
}: {
  onChooseFundingAccount: () => void
}) {
  const { snapshot, restoreCostsNode } = useSnapshot()
  const [deletedDismissed, setDeletedDismissed] = useState(false)
  const costs = resolveCostsEdge(snapshot)

  useEffect(() => {
    if (snapshot.costs.included) {
      setDeletedDismissed(false)
    }
  }, [snapshot.costs.included])

  const showDeleted = !snapshot.costs.included && !deletedDismissed
  const showUnfunded = snapshot.costs.included && !costs.exists

  if (!showDeleted && !showUnfunded) {
    return null
  }

  return (
    <div className="grid gap-3">
      {showDeleted ? (
        <Alert>
          <AlertTitle>Costs node deleted</AlertTitle>
          <AlertDescription>
            <p>
              Monthly Costs of {formatMonthly(costs.amount)} are excluded from
              projections while the Costs node is deleted. Your budget and
              Accounts are unchanged.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setDeletedDismissed(false)
                  restoreCostsNode()
                }}
              >
                Restore Costs node
              </Button>
              <Button
                type="button"
                variant="neutral"
                size="sm"
                onClick={() => setDeletedDismissed(true)}
              >
                Dismiss
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}

      {showUnfunded ? (
        <Alert variant="destructive">
          <AlertTitle>Costs is unfunded</AlertTitle>
          <AlertDescription>
            <p>
              {unfundedMessage(costs.reason)} No Costs edge exists, so Monthly
              Costs produce no projected outflow.
            </p>
            <div className="mt-3">
              <Button type="button" size="sm" onClick={onChooseFundingAccount}>
                Choose a funding Account
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
