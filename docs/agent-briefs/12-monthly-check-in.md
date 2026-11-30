# In-app monthly check-in

## What to build

Thirty days after the last review, the app prompts the user to review their plan. The prompt can be dismissed for the current session only, completing it resets the review timestamp, and the dashboard carries a task while a review is due. No email or text is sent.

## Acceptance criteria

- [ ] A review is due when 30 days have elapsed since `lastReviewAt`; a missing timestamp is treated as due.
- [ ] The prompt appears in-app and offers “Review now” and “Dismiss”.
- [ ] “Review now” sets `lastReviewAt` to now, persists it, and removes the prompt and dashboard task.
- [ ] “Dismiss” hides the prompt for the current session only and does not change `lastReviewAt`.
- [ ] After a session-only dismissal, a later reload shows the prompt again until the review is completed.
- [ ] The dashboard task “Review your plan” appears while a review is due and disappears after completion.
- [ ] No text or email delivery is introduced.
- [ ] Setup completion sets `lastReviewAt` (ticket 3); this ticket consumes it.
- [ ] Tests use a fake clock and cover the 29-, 30-, and 31-day boundaries.

## Implementation notes

- Put the pure logic in the domain or a small data selector: `isReviewDue(lastReviewAt, now)` and `completeReview(snapshot, now)`.
- Use a fixed 30-day threshold. Compare timestamps in a timezone-safe way; store ISO strings.
- Dismissal is React state or context for the session. Never write it to the snapshot.
- Use Neobrutalism `Dialog` or `Alert Dialog` for the prompt, with accessible titles and focus handling.
- Reuse the dashboard task engine from ticket 3. The task is derived from `lastReviewAt`, not from whether the prompt was dismissed.
- Make the current time injectable so tests do not depend on the real clock.

## Test plan

- 29 days → not due; 30 days → due; 31 days → due.
- Missing `lastReviewAt` → due.
- Completing writes the new timestamp and clears the task.
- Dismissing does not change the snapshot and does not trigger a save.
- Reload after dismissal shows the prompt again while still due.
- Dashboard task derivation follows the due state.

## Out of scope

- Email, text, or push notifications.
- Configurable review cadence.
- Any backend.
