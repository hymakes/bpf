# Costs node and Costs Funding Account lifecycle

## What to build

The Costs node represents Monthly Costs leaving one chosen cash Account. It stays in sync with the budget, can be funded, unfunded, deleted, and restored, and every state explains itself with a warning and a dashboard task instead of silently producing wrong numbers.

## Acceptance criteria

- [ ] When included, the Costs node is present on the map and displays the derived Monthly Costs from the budget categories.
- [ ] The Costs Funding Account can be set to exactly one cash or savings Account. Investment Accounts cannot be chosen.
- [ ] When a funder is chosen, the Costs edge exists and its amount always equals the current Monthly Costs.
- [ ] When no funder is chosen, the Costs node is visible but unfunded: no Costs edge, no projected outflow, and a visible warning.
- [ ] The dashboard shows “Choose a Costs Funding Account” when Monthly Costs > 0, the node is unfunded, and a cash or savings Account exists.
- [ ] Deleting the Costs Funding Account clears the funder, removes the Costs edge, leaves the Costs node unfunded, and does not auto-select another cash Account.
- [ ] The dashboard shows a task to add or choose a cash Account after the funder is deleted.
- [ ] The Costs node itself can be deleted. While deleted it is absent from the graph, no Costs outflow applies, and a dismissable warning explains that Monthly Costs are excluded from projections.
- [ ] A deleted Costs node can be restored from the side panel or from the warning. Restoration reuses the previous funder only if it still exists and is still a cash or savings Account; otherwise the restored node is unfunded.
- [ ] The dashboard task to restore the Costs node remains until the node is restored, even after the warning is dismissed.
- [ ] The Costs node state survives refresh.

## Implementation notes

- The Costs edge is derived, not stored in `transfers`. Resolve it from `costs.included`, `costs.fundingAccountId`, the Accounts list, the Account Types config, and Monthly Costs. This guarantees the edge can never drift from the budget.
- Add a pure `monthlyCosts(budget)` selector and a `resolveCostsEdge(snapshot)` result with `{ exists, funder, amount, reason }`. The adapter and projection both consume this result.
- `CostsState` holds `included`, `fundingAccountId`, and `previousFundingAccountId`. Set `previousFundingAccountId` when the Costs node is deleted so restore can reuse it; validate it on restore.
- When the funder Account is deleted, clear both `fundingAccountId` and `previousFundingAccountId`. Do not fall back to another Account.
- Warning dismissal is session-only UI state; it must not change the snapshot. The dashboard task is derived from state, not from warning dismissal.
- Use Neobrutalism `Alert`, `Button`, `Select`, `Sheet`, `Badge`, and `Empty` for the unfunded and deleted states.
- Add a custom Costs node to the ReactFlow adapter, including an unfunded visual treatment.

## Test plan

- Monthly Costs sums all six categories.
- Costs edge exists only when included, funded, and the funder is cash or savings.
- Edge amount tracks budget changes.
- Unfunded state produces no edge and the warning reason.
- Deleting the funder clears it and does not auto-select another Account.
- Deleting the Costs node removes it and the edge; restoring reuses a valid previous funder.
- Restoring when the previous funder is gone or no longer cash leaves it unfunded.
- Dashboard tasks appear and disappear at the right transitions.
- Refresh preserves included, funder, and previous funder.

## Out of scope

- Projection math (ticket 6).
- The What-If Monthly Costs override (ticket 8).
- Any second Costs node or multiple funders. The model is a singleton by design.
