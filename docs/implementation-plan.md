# Implementation Plan: Blueprint Personal Finance

This plan uses a **skeleton-first** approach: make every major boundary exist end-to-end with stubs before filling in real behaviour. The goal is to validate the shape of the app — routes, data contracts, storage, domain/adapter boundary, and test harness — while the cost of change is still low.

## Principles

- **Skeleton before depth.** First make every view reachable and every boundary real enough to compile, persist, and test.
- **Vertical slices after the skeleton.** Build one complete user capability at a time, not one layer at a time.
- **Pure domain core.** `src/domain/` contains types and calculations with no React or ReactFlow imports.
- **Thin rendering adapter.** ReactFlow nodes and edges are derived from domain state for display only.
- **No math in UI components.** Components render values; the domain computes them.
- **Approval boundaries.** Ask before adding dependencies or changing the persisted schema.
- **Tests before commits.** Domain logic gets unit tests; each slice gets at least one integration test.

## Phase 0 — Skeleton

The skeleton is intentionally incomplete but end-to-end. It should prove the architecture and the main user journey without pretending the features are finished.

### Scaffold

- Vite + React 18 + TypeScript + TailwindCSS.
- Test runner and baseline test scripts.
- Neobrutalism UI setup.
- ReactFlow setup.
- Dependency approval checkpoint before installing anything not already approved by the spec.

### Folder shape

```text
src/
  app/                 routing and app shell
  components/          shared UI wrappers and layout
  data/                localStorage, snapshot validation, defaults
  domain/              pure types, config validation, calculations
  adapters/reactflow/  domain graph -> ReactFlow nodes/edges
  views/
    landing/
    setup/
    dashboard/
    account-map/
    retirement-planner/
tests/
  unit/
  integration/
```

### Data contracts

- Domain types for Account, Account Type, Income, Costs, Transfer, Savings Goal, Priority Order, Profile, Budget Categories, and Snapshot.
- JSON account-type config with the v1 types: Cash, Savings, 401k, HSA, Brokerage, Roth IRA.
- `schemaVersion` constant and an empty-snapshot factory.
- Validation functions for snapshot shape and account-type config.
- No feature calculations yet beyond explicitly marked stubs.

### Storage skeleton

- One localStorage key: `bppf`.
- Load, validate, and save functions.
- Debounced autosave hook.
- Unknown or newer schema version shows a clear error with import/export or reset options.
- No migration logic in v1.

### Adapter skeleton

- Map domain accounts, income, costs, and transfers into ReactFlow nodes and edges.
- Auto-layout positions.
- Node positions are not persisted or exported.
- No projection values yet; show placeholder values.

### View skeleton

- **Landing:** hero, CTA, video placeholder, feature sections.
- **Setup:** questionnaire shell with skip paths.
- **Dashboard:** rating placeholders, task list shell, budget donut placeholder, Cash Reserve section placeholder.
- **Account map:** ReactFlow canvas, empty state, side-panel shell, Projection/What-If shell.
- **Retirement planner:** input shell, chart placeholder, readiness/rating placeholder.

### Skeleton tests

- Snapshot round-trip through localStorage.
- Snapshot validation accepts a valid empty snapshot and rejects a bad shape.
- Account-type config validation.
- Adapter maps a small graph to the expected nodes/edges.
- App smoke test: landing → setup → dashboard → account map → retirement planner.

### Skeleton exit criteria

- The app boots and every major view is reachable.
- An empty snapshot persists across refresh.
- The domain/adapter boundary is real: no React imports in `src/domain/`, no domain math in views.
- The test harness is green.
- Projection, allocation, and retirement results are clearly placeholders, not silently wrong numbers.
- No dead-end routes and no half-wired forms.

### Manual skeleton smoke path

1. Open the landing page.
2. Start setup, skip every question, reach the dashboard.
3. Refresh and confirm state survives.
4. Open the account map and see the empty graph.
5. Add a placeholder account through the side panel.
6. Open the retirement planner and see the empty state.
7. Export a snapshot and import it back.

## Phase 1 — Setup, profile, and persistence

- Complete guided setup: budget categories, savings goals, accounts and types, skippable questions.
- Defaults: current age 25, retirement age 65, Emergency Target 3 months.
- Skipping current age keeps 25; clearing it creates the dashboard task.
- Autosave every change.
- Derive dashboard tasks from state.
- Save `lastReviewAt` when setup completes.

**Done when:** a new user can complete or skip setup, refresh, and see the same dashboard state.

## Phase 2 — Account map CRUD

- Side-panel forms for accounts, income nodes, costs, and transfers.
- Validation: positive transfer amounts, no self-transfers, cycles allowed, Income outgoing cap warning.
- Costs Funding Account selection, unfunded state, deletion and restoration.
- Income, account, and transfer deletion rules.
- ReactFlow adapter updates from domain state.
- Auto-layout and view-only dragging.

**Done when:** the user can build and edit a complete graph without touching saved data directly.

## Phase 3 — Projection and What-If in the account map

- Horizon: default 10, min 1, max 60.
- Monthly engine: effective monthly rate, return on starting balance, then transfers.
- Income injections and Costs outflows.
- Negative balances surfaced, not blocked.
- What-If edits balances, rates, transfer amounts, income, Monthly Costs as one total, and horizon.
- Reset restores real values; saved data never mutates.
- Graph nodes show end-of-horizon values.
- Breakdown table: aggregate month row, expandable per-account rows, year grouping, sticky header, year jump.

**Done when:** a scenario can be run, reset, and compared without changing saved data.

## Phase 4 — Short-term rating and Cash Reserve Allocation

- Monthly Costs from budget categories.
- Cash Reserve from cash and savings Accounts.
- Emergency Target default 3 months.
- Savings Goals progress-only; current saved does not affect allocation.
- Priority Order with up/down controls; Emergency Fund first by default.
- Derived allocation: Emergency Fund first in order, then goals to full target, until reserve exhausted.
- Goals without targets excluded from allocation.
- Total Coverage and zero-Monthly-Costs behaviour.
- Dashboard labels for Saved so far vs Covered by allocation.

**Done when:** the short-term dashboard is fully derived from saved state and no allocation is editable.

## Phase 5 — Retirement planner

- Starting Portfolio from Investment Accounts.
- Per-account annual rates.
- Age bounds: current age 18–99; retirement age current + 1 to 100.
- Inflation default 2.5% with Include inflation toggle.
- Retirement Income Target live default of `Monthly Costs × 12`; user-owned once saved.
- Include ongoing transfers toggle, default off.
- Equal-share withdrawals with shortfall redistribution across remaining accounts.
- Start-of-year withdrawals, then returns on the remaining balance.
- Per-account withdrawal tax treatment.
- Chart to age 100 and Retirement Readiness marker.
- Long-Term Rating and missing-data states.

**Done when:** retirement inputs, readiness, and rating are fully deterministic and unit-tested.

## Phase 6 — Export, import, and check-in

- Versioned snapshot export including `lastReviewAt`.
- Exclude account-type config and node positions.
- Import validates shape and version; replace-only after explicit confirmation.
- Unsupported version shows a clear error with no changes.
- 30-day check-in, initialized at setup, reset on completion, session-only dismissal.

**Done when:** backup/restore and check-in behaviour are covered by integration tests.

## Phase 7 — Landing polish and learning support

- Final draft landing copy and video placeholder.
- Finance explainers for Emergency Target, Withdrawal Rate, inflation, Tax-Advantaged Accounts, and the 4% rule.
- Responsive and keyboard-accessible states.
- Empty, warning, and error states.
- Neobrutalist visual polish.

**Done when:** the main flows are usable on desktop and mobile, and warnings are visible without blocking the user.

## Cross-cutting checks

- Run tests before every commit.
- Keep `src/domain/` free of React and ReactFlow imports.
- Review dependency additions against the approval boundary.
- Treat schema changes as spec changes.
- Keep the skeleton honest: a placeholder must not look like a real calculated result.
