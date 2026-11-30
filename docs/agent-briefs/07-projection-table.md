# Projection monthly breakdown table

## What to build

Below the account map, the user can inspect the Projection month by month. Each year is a collapsible section, each month has one aggregate row, and any month expands into per-account rows. The table has a sticky header and a year jump, and no pagination.

## Acceptance criteria

- [ ] The table shows one aggregate row per month with month, starting balance, return, transfers in, transfers out, and ending balance.
- [ ] Each month row expands to show the same columns per Account. Account rows are collapsed by default.
- [ ] Rows are grouped by year in collapsible sections, with the current year clearly labelled.
- [ ] The table header is sticky while scrolling.
- [ ] A year jump control scrolls to the selected year group.
- [ ] There is no pagination.
- [ ] Negative values are visually distinct and correctly signed.
- [ ] Currency and percentages are formatted consistently.
- [ ] All values come from the projection result; the component performs no financial math.
- [ ] Expand, collapse, and year jump are keyboard accessible.

## Implementation notes

- Add a pure grouping selector, e.g. `groupProjectionByYear(result)`, that returns years → months → aggregate + per-account rows. Do not regroup or sum in the component.
- Treat the aggregate as the sum of account rows plus any unallocated income? No: income is always transferred into an Account, and Costs always leaves an Account, so the aggregate is the sum of Account rows. Assert this in a test.
- Use Neobrutalism `Table`, `Collapsible` or `Accordion`, `Button`, and `Select` for the year jump. Keep the year jump as a labelled control.
- Sticky header: apply `sticky top-0` to the table header inside the scroll container. Ensure the Neobrutalism border and shadow treatment still looks correct.
- Use a shared view model for row display values so the aggregate and account rows render through the same component.
- Expand state is local UI state keyed by month; it resets when the projection changes.
- Consider performance at 60 years: render only expanded account rows. Do not create every per-account row up front if it is collapsed.

## Test plan

- Grouping produces the expected number of years and months, including a partial final year.
- Aggregate starting balance, return, transfers in, transfers out, and ending balance equal the sum of the per-account rows.
- Account rows are collapsed initially.
- Expanding a month reveals the correct per-account rows.
- Year jump targets the correct group.
- Negative balances render with the negative treatment.
- Keyboard activation toggles a month row.

## Out of scope

- Changes to the projection math (ticket 6).
- Exporting the table.
- What-If Mode (ticket 8), though the table must read from whatever result the scenario produces.
