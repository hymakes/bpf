# What-If Mode with reset

## What to build

Inside the account map, the user can enter What-If Mode and change financial inputs to see a different Projection without changing saved data. Names, account types, node identities, and tax flags stay fixed. A Reset control restores the real values, and leaving the mode discards the scenario.

## Acceptance criteria

- [ ] A clear toggle enters and leaves What-If Mode.
- [ ] In What-If Mode the user can edit Account balances, Account annual rates, Transfer amounts, Income monthly amounts, Monthly Costs as a single total, and the horizon.
- [ ] Names, Account Types, node identities, and Withdrawal Tax Treatment are read-only in the scenario.
- [ ] Editing Monthly Costs as a single total keeps the Costs edge synced and does not change the budget categories.
- [ ] Graph end-of-horizon values and the monthly breakdown table update from the scenario.
- [ ] Saved data never changes: the snapshot is deep-equal before and after editing, resetting, and leaving the mode.
- [ ] A Reset button restores all real values. The reset is visible and unambiguous.
- [ ] The UI clearly marks when the scenario differs from saved values.
- [ ] Scenario state is not persisted; refresh returns to the saved values.
- [ ] Scenario inputs obey the same validation as real inputs, including positive Transfer amounts and the horizon range.

## Implementation notes

- Model the scenario as a separate `ProjectionScenario` derived from the snapshot, with overrides for account balances, annual rates, transfer amounts, income amounts, Monthly Costs, and horizon. Do not put scenario fields into `Snapshot`.
- Build a normalized `ProjectionInput` from the snapshot plus the overrides. The projection engine from ticket 6 must not know whether values are real or hypothetical.
- Resolve the Costs edge with the scenario Monthly Costs, but read the funder and included state from the saved Costs state. The budget stays untouched.
- Keep scenario state in a context or in the account-map view state. Leaving What-If Mode drops it.
- Use Neobrutalism `Switch` or `Toggle` for the mode, `Alert` for the “saved data is unchanged” banner, `Button` for Reset, and the same form primitives for scenario fields.
- Disable or omit fixed fields rather than silently ignoring edits.
- The scenario must not write to the autosave store. Add an integration test that spies on saves.

## Test plan

- Override each editable field and confirm the resulting graph and table reflect it.
- Fixed fields cannot be edited.
- Scenario Monthly Costs changes the Costs edge amount and leaves budget categories unchanged.
- Reset restores every real value.
- Leaving the mode discards the scenario.
- Snapshot remains deep-equal through edit, reset, and exit; no save is triggered by scenario changes.
- Invalid scenario values are rejected consistently.

## Out of scope

- Saving, naming, or comparing scenarios.
- What-If for Cash Reserve Allocation (ADR-0001 makes it derived-only).
- Changes to the retirement planner, whose inputs are saved values, not a scenario.
