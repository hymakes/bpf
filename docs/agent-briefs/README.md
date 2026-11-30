# Agent briefs

One brief per GitHub issue. Each brief is also the issue body, so an agent can work from either the tracker or the repo.

## Read first

- `PROJECT_SPEC_V2.md` — the working specification.
- `docs/implementation-plan.md` — phase order and skeleton-first intent.
- `GLOSSARY.md` — use these terms in code, tests, and UI copy.
- `docs/adr/` — the decisions that constrain the ticket.
- `docs/agents/domain.md` and `docs/agents/issue-tracker.md`.

## Repo rules

- `src/domain/` is pure: no React or ReactFlow imports.
- All math and computation lives in the domain, never in a component.
- Components have one responsibility. Reuse before adding.
- Tailwind CSS only; no new CSS files beyond the Tailwind entry and generated theme tokens.
- Use the domain vocabulary from `GLOSSARY.md`.
- Tests before commits: domain logic gets unit tests; each slice gets an integration test.
- Approval boundaries: ask before adding a dependency not already approved by the spec, and treat any persisted-schema change as a spec change.

## Stack and UI

- React 18, Vite, TypeScript, TailwindCSS.
- **Neobrutalism UI is the component library.** It is a shadcn-based collection. Install the theme and components from https://www.neobrutalism.dev/docs/installation. Typical flow:
  - New project: `pnpm dlx shadcn@latest init https://neobrutalism.dev/r/styling/blue.json` (choose a palette).
  - Add a component: use the CLI command on that component's docs page, e.g. https://www.neobrutalism.dev/docs/button.
  - Generated primitives live in `src/components/ui/`; app-specific wrappers live in `src/components/`.
- Prefer Neobrutalism primitives over hand-rolled UI: Button, Card, Input, Label, Select, Switch, Checkbox, Progress, Badge, Alert, Dialog, Alert Dialog, Sheet (side panel), Tabs, Table, Collapsible, Accordion, Tooltip, Popover, Empty, Chart, Questionnaire.
- ReactFlow renders the account map. The adapter is thin and display-only.
- localStorage key: `bppf`. No backend.

## Working a ticket

1. Confirm every blocking issue is closed.
2. Read the brief and the ADRs it names.
3. Implement the slice end to end, including tests.
4. Run the full test suite before committing.
5. Keep the issue's acceptance criteria checkboxes current.
6. Do not close or modify parent issues.

## Ticket index

Work the frontier: any ticket whose blockers are all closed.

| # | Ticket | Blocked by | Brief |
| --- | --- | --- | --- |
| 1 | Scaffold, domain contracts, and snapshot storage | — | [01](01-scaffold-domain-storage.md) |
| 2 | Routed walking skeleton with ReactFlow adapter | 1 | [02](02-routed-skeleton.md) |
| 3 | Guided setup, profile defaults, and derived dashboard tasks | 2 | [03](03-guided-setup.md) |
| 4 | Account map CRUD for Accounts, Income, and Transfers | 2 | [04](04-account-map-crud.md) |
| 5 | Costs node and Costs Funding Account lifecycle | 3, 4 | [05](05-costs-node.md) |
| 6 | Projection engine and end-of-horizon account map | 5 | [06](06-projection-engine.md) |
| 7 | Projection monthly breakdown table | 6 | [07](07-projection-table.md) |
| 8 | What-If Mode with reset | 5, 7 | [08](08-what-if-mode.md) |
| 9 | Short-Term Rating and Cash Reserve Allocation | 3, 4 | [09](09-short-term-rating.md) |
| 10 | Retirement planner: portfolio growth, drawdown, and chart | 3, 4 | [10](10-retirement-planner.md) |
| 11 | Retirement Readiness and Long-Term Rating | 10 | [11](11-retirement-readiness.md) |
| 12 | In-app monthly check-in | 3 | [12](12-monthly-check-in.md) |
| 13 | Versioned export and replace-only import | 5, 9, 10, 12 | [13](13-export-import.md) |
| 14 | Landing page: draft copy, CTA, and lazy video tour panel | 2 | [14](14-landing-page.md) |
| 15 | Learning explainers and UX polish | 9, 11 | [15](15-explainers-polish.md) |

Each ticket is also a GitHub issue in `hymakes/bpf`, labelled `ready-for-agent`, with the blocking edges set as native GitHub dependencies. The issue body mirrors the brief file.
