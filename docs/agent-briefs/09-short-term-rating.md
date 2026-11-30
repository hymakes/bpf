# Short-Term Rating and Cash Reserve Allocation

## What to build

The dashboard derives the Short-Term Rating entirely from saved state. It shows how much of the Emergency Fund and each Savings Goal the current Cash Reserve can fund, in the user's Priority Order, plus Total Coverage. The allocation is not editable and goals' current saved amounts are progress only.

## Acceptance criteria

- [ ] Monthly Costs equals the sum of housing, food, transportation, utilities, insurance, and subscriptions.
- [ ] Cash Reserve equals the combined balance of all cash and savings Accounts.
- [ ] Emergency Target is an editable number of months, defaulting to 3.
- [ ] Priority Order always contains the Emergency Fund. New Savings Goals append to the bottom; deleting a goal removes it; reordering uses up/down controls and persists.
- [ ] Cash Reserve Allocation walks the Priority Order, funding the Emergency Fund up to `Emergency Target × Monthly Costs` and each goal up to its full target, until the reserve is exhausted.
- [ ] Each Savings Goal's current amount saved does not affect the allocation.
- [ ] A Savings Goal without a target amount is excluded from allocation; its dashboard task remains.
- [ ] The dashboard shows emergency fund percentage funded, fully funded goals, goals not fully funded, and Total Coverage = Cash Reserve ÷ Monthly Costs.
- [ ] If Monthly Costs is 0, the dashboard shows “add monthly costs” instead of dividing by zero.
- [ ] Each goal row shows “Saved so far” and “Covered by allocation” as separate labels.
- [ ] The allocation is derived and has no editing controls.
- [ ] The budget donut uses the six categories.

## Implementation notes

- Put the logic in `src/domain/shortTerm.ts`: `monthlyCosts`, `cashReserve`, `emergencyTargetAmount`, `allocateCashReserve`, `totalCoverage`, and a summary selector for the dashboard.
- Use a sentinel `EMERGENCY_FUND_ID` in `priorityOrder`. Initialize new users with `[EMERGENCY_FUND_ID]`; append goal ids on creation; remove them on goal deletion. Keep the sentinel always present.
- Allocation result per item: id, kind, target amount, allocated amount, funded boolean, shortfall. Funded goals are those with allocated ≥ target; not funded otherwise. A goal with a null target is excluded entirely.
- Total Coverage returns `null` when Monthly Costs is 0 so the UI can show the message instead of `Infinity`.
- Use Neobrutalism `Card`, `Progress`, `Badge`, `Table`, `Button`, and `Empty`. Up/down controls need accessible labels and should be disabled at the ends.
- Do not use drag-and-drop.
- Keep the Emergency Fund row visually distinct from Savings Goal rows, and keep the two money labels visually separate so “Saved so far” is never mistaken for allocated coverage.

## Test plan

- Monthly Costs sums the six categories.
- Cash Reserve includes cash and savings only, excluding investment Accounts.
- Allocation funds the Emergency Fund first, then goals in order, until the reserve is exhausted.
- A goal with no target is excluded; a goal with a current saved amount above or below its target still allocates against the target only.
- Total Coverage is correct and returns the zero-costs state when Monthly Costs is 0.
- Reordering persists and changes the allocation.
- New goals append; deleted goals leave the order.
- Dashboard summary reports funded and unfunded goals correctly.

## Out of scope

- What-If or editable allocation (ADR-0001).
- Retirement planner ratings.
- Editing budget categories from this section; use the existing deep links.
