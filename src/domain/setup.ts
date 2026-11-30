import type { Snapshot } from './types'

export function markSetupComplete(
  snapshot: Snapshot,
  completedAt: string,
): Snapshot {
  return {
    ...snapshot,
    profile: { ...snapshot.profile, lastReviewAt: completedAt },
  }
}
