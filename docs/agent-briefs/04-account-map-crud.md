# Account map CRUD for Accounts, Income, and Transfers

## What to build

The user can build and edit the financial graph through side-panel forms without touching storage. Accounts, Income sources, and Transfers can be created, edited, and deleted; deleting a node removes its connected Transfers; invalid Transfers are blocked; and an Income whose outgoing Transfers exceed its monthly amount shows a visible warning without stopping the projection.

## Acceptance criteria

- [ ] A side-panel form creates, edits, and deletes Accounts with name, Account Type, balance, annual rate of return, and Withdrawal Tax Treatment.
- [ ] New Accounts default their annual rate to 0 and their Withdrawal Tax Treatment from the Account Type.
- [ ] A side-panel form creates, edits, and deletes Income nodes with a name and monthly amount only; Income has no balance, rate, or tax fields.
- [ ] A side-panel form creates, edits, and deletes Transfers from Income or Account to Account with a positive monthly amount.
- [ ] Self-transfers are rejected. Cycles between Accounts are allowed and do not block saving.
- [ ] Deleting an Account or Income removes every Transfer connected to it. Deleting a Transfer leaves both endpoint nodes intact.
- [ ] If an Income's total outgoing Transfers exceed its monthly amount, a visible warning appears on the map and in the Income form, but the Transfer amounts are kept and will be used by the projection.
- [ ] Account, Income, and Transfer changes persist and re-render the graph after reload.
- [ ] Re-layout is deterministic; dragging is view-only and resets on reload.
- [ ] Forms show field-level validation errors and never write invalid data to the snapshot.

## Implementation notes

- Put graph mutations in the pure domain layer, e.g. `addAccount`, `updateAccount`, `deleteAccount`, `addIncome`, `updateIncome`, `deleteIncome`, `addTransfer`, `updateTransfer`, `deleteTransfer`. Each returns a new `Snapshot` and validates its input.
- Look up Account Types from the validated config. Cash and Savings do not use `taxOnWithdrawal` in calculations; hide the control for them or show it disabled with an explanation.
- Transfer endpoints are typed: `{ kind: 'account' | 'income'; id }` and the Costs endpoint `{ kind: 'costs' }`. The Costs endpoint is owned by ticket 5, so this ticket only creates account-to-account and income-to-account Transfers.
- Compute the Income cap warning as a domain selector over the graph, not in the node component. The warning should identify the offending Income and the overage.
- Use Neobrutalism `Sheet` for the side panel, `Tabs` to switch between Accounts, Income, and Transfers, `Form`, `Input`, `Label`, `Select`, `Switch`, `Button`, `Alert`, `Badge`, and `AlertDialog` for delete confirmation.
- Clicking a node or edge opens the relevant form in the side panel. The panel is the only editing surface; do not edit inline on the canvas.
- Keep ReactFlow node arrays derived from the domain snapshot. Delete cascade happens in the domain, then the adapter recomputes.
- Deleting an Account that is the Costs Funding Account is handled by ticket 5. Do not auto-select another funder.

## Test plan

- Unit tests for every mutation, including delete cascade from Account and Income.
- Validation: zero or negative Transfer amount, self-transfer, missing endpoint, unknown Account Type.
- Cycles are accepted.
- Income over-allocation produces the warning with the correct overage.
- Integration test: add Account, add Income, add Transfer, edit each, delete a node, confirm connected Transfers disappear and the rest persist after reload.
- Adapter reflects CRUD without reading positions from storage.

## Out of scope

- The Costs node and Costs Funding Account lifecycle (ticket 5).
- Projection and What-If Mode.
- Any transfer that touches the Costs node.
