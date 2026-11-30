# Routed walking skeleton with ReactFlow adapter

## What to build

Every major view is reachable and the architecture is real end to end. The app shell navigates between landing, setup, dashboard, account map, and retirement planner. Setup can be skipped into a persisted snapshot, the account map renders a ReactFlow graph from domain state, and a minimal side-panel form can add an Account that survives refresh and appears as a node. Placeholders are visibly placeholders, not fake calculations.

## Acceptance criteria

- [ ] Landing, Setup, Dashboard, Account Map, and Retirement Planner render and navigate between each other.
- [ ] Setup can be skipped and produces a persisted snapshot; refresh keeps it.
- [ ] Dashboard shows clearly labelled placeholders for both ratings, the task list, the budget donut, and the Cash Reserve section.
- [ ] Account map renders ReactFlow with an empty state.
- [ ] A minimal side-panel add-account form creates an Account, persists it, and renders it as a node after reload.
- [ ] The adapter maps accounts, incomes, costs, and transfers to nodes and edges with deterministic auto-layout; node positions are never persisted.
- [ ] The retirement planner shows its empty state and a link back to the account map.
- [ ] Placeholder values use a Badge or Alert labelled as placeholders, not as results.
- [ ] A smoke test covers landing → skip setup → dashboard → account map → add account → retirement planner.

## Implementation notes

- Use Neobrutalism `Sidebar` or `NavigationMenu`, `Card`, `Button`, `Badge`, `Sheet`, `Alert`, and `Empty` for the shell.
- Routing: propose `react-router-dom`; if the owner prefers no router dependency, use a typed view state in the app shell. Treat the router as a dependency approval checkpoint.
- ReactFlow: use the current ReactFlow package (the spec links reactflow.dev). Define custom node types for `account`, `income`, and `costs`; edges carry their label and amount.
- Auto-layout is deterministic and layered left to right: Income nodes, then Accounts, then Costs. Sort by insertion order within a layer so reloads are stable. Fit the view once after layout.
- Dragging, if enabled, updates only ReactFlow's local node state. Never write positions into the snapshot.
- The side-panel shell is a Neobrutalism `Sheet`. The minimal account form collects name, account type, and balance. Full create/edit/delete and validation arrive in ticket 4.
- Keep the adapter in `src/adapters/reactflow/`, taking a display model built from domain state. No domain math in the adapter or components.
- Setup skip path should create or reuse an empty snapshot and set `lastReviewAt`; ticket 3 owns the real setup flow.

## Test plan

- Adapter maps a small graph (one account, one income, one transfer) to the expected nodes and edges.
- Smoke test for the full navigation path and persistence after adding an Account.
- Test that placeholder panels are labelled as placeholders.
- Test that reload recomputes layout and does not read persisted positions.

## Out of scope

- Full CRUD, validation, and income/transfer forms (ticket 4).
- The Costs node lifecycle (ticket 5).
- Projection, allocation, and retirement math.
- Real ratings and tasks.
