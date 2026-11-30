# Project Spec v2: Blueprint Personal Finance

This supersedes `PROJECT_SPEC.md` as the working specification. The original file is preserved for history. Domain terms used here are defined in `GLOSSARY.md`; architectural decisions are recorded in `docs/adr/`.

## Objective

Build a web app that people can use for short-term and long-term financial planning while also learning personal finance along the way. Short-term planning covers monthly budget, short-term savings goals, and emergency coverage. Long-term planning projects when the user can retire by modelling asset values, rate of return, inflation, and taxes at withdrawal. Users can view all income, accounts, and transfers in an interactive graph, and run non-destructive what-if projections.

App name: **Blueprint Personal Finance**. Local persistence key: **`bppf`**.

## Preserved foundations

- **Tech stack**: React 18, Vite, TypeScript, TailwindCSS; Neobrutalism UI components (https://www.neobrutalism.dev/docs); ReactFlow for the account map (https://reactflow.dev/learn); browser localStorage for persistence.
- **Coding standards**: use existing components and Neobrutalism UI components when able; components have a single responsibility; all math/computation lives outside UI components; use Tailwind CSS instead of CSS files.
- **Project structure**: `src/` application source, `tests/` unit and integration tests, `docs/` documentation.
- **Boundaries**: always run tests before commits and follow naming conventions; ask first before database schema changes or adding dependencies; never commit secrets or edit `node_modules/`.
- **Architecture**: pure domain core in `src/domain/` with no React/ReactFlow imports; ReactFlow nodes/edges are a thin rendering adapter. See `docs/adr/0005-pure-domain-core-with-reactflow-adapter.md`.

## Domain model

See `GLOSSARY.md` for canonical definitions. Key concepts: **Account**, **Account Type**, **Investment Account**, **Cash Reserve**, **Income**, **Costs**, **Transfer**, **Monthly Costs**, **Emergency Target**, **Savings Goal**, **Priority Order**, **Cash Reserve Allocation**, **Total Coverage**, **Short-Term Rating**, **Starting Portfolio**, **Retirement Income Target**, **Withdrawal Rate**, **Effective Withdrawal Tax Rate**, **Tax-Advantaged Account**, **Withdrawal Tax Treatment**, **Retirement Readiness**, **Projection**, **What-If Mode**.

## User flow

### Landing page

- Neobrutalist layout with a grid structure.
- Standard hero section with a CTA into the app.
- Space for a video tour of the app.
- Space for features and reasons to use the app.
- Short inline explainers for key finance concepts appear where those concepts are used in the app.

### Guided setup for new users

- Use the Questionnaire component from Neobrutalism UI components.
- Collect monthly budget categories: housing, food, transportation, utilities, **insurance**, and subscriptions.
- Collect short-term savings goals (house, car, etc.): name, target amount, current amount saved, optional target date.
- Collect the user's accounts and their types.
- Defaults: **current age 25**, **retirement age 65**. Both are editable.
- Users can skip any question. Skipped items get neutral values (budget categories 0, no goals, no accounts); nothing blocks access to the dashboard. Incomplete items become dashboard tasks.
- Setup can be reopened from the dashboard at any time.

### Dashboard

- Shows a **Short-Term Rating** and a **Long-Term Rating**.
- Shows a list of **derived tasks** based on current state:
  - Add current age (only if cleared by the user)
  - Add monthly costs when Monthly Costs = 0
  - Add investment accounts when none exist
  - Complete savings goals missing a target
  - Review your plan when the monthly check-in is due
- Shows the budget broken into categories in a donut graph.
- Allows any values to be edited from here (deep-linking to the relevant form).
- Shows a **Cash Reserve** section with total cash reserve, emergency fund percentage funded, fully funded goals, unfunded goals, and **Total Coverage**.
- Links to the account map view.
- Monthly in-app check-in prompt when no review has happened in roughly 30 days. No text/email delivery in v1. See `docs/adr/0004-in-app-monthly-check-in.md`.

### Account map view

- Directed graph of the user's income, costs, and accounts using ReactFlow.
- **Account node**: name, type, current balance, editable annual rate of return, `taxOnWithdrawal` flag.
- **Income node**: special source node with name and monthly amount only — no balance, rate, or tax fields.
- **Costs node**: special sink node representing **Monthly Costs** leaving a cash account. Its amount is derived from budget categories, not entered on the graph.
- **Transfer edge**: source node → destination **Account**, with a positive monthly amount. No self-transfers; cycles between accounts are allowed; negative balances are surfaced in projections rather than blocked.
- The Costs node is funded by exactly one cash **Account** chosen by the user; the edge amount stays synced with Monthly Costs.
- Add/edit/delete happens through a side-panel form, not inline canvas editing. Deleting a node removes its connected transfers; deleting a transfer leaves nodes intact.

### Account type configuration

Account types are defined in a JSON config file so new types can be added later as configuration. See `docs/adr/0003-json-configured-account-types.md`.

- Types in v1: **Cash, Savings, 401k, HSA, Brokerage, Roth IRA**. High-yield savings is removed.
- Each type config has: `id`, `label`, `category` (`cash` | `investment`), `taxAdvantaged`, and a default `taxOnWithdrawal` value.
- There is no rate of return in the type config. Each individual **Account** has its own editable annual rate of return, defaulting to 0.
- `taxAdvantaged` is descriptive classification. `taxOnWithdrawal` is the behavioural boolean actually used in calculations:
  - Roth IRA → default `false` (tax-free)
  - HSA → default `true`; user sets `false` for qualified healthcare use
  - 401k / Brokerage → default `true`
  - Cash / Savings → not used in retirement withdrawals

### Projection and What-If Mode

- The user chooses a projection horizon in **years**: default 10, min 1, max 60.
- **What-If Mode**: every input — balances, rates, transfers, income, costs, and horizon — is editable in the scenario, but saved data is never changed. A **Reset** button restores all real values. See `docs/adr/0001-non-destructive-what-if-simulations.md`.
- Monthly mechanics:
  1. Convert each account's annual rate to an effective monthly rate: `(1 + r)^(1/12) - 1`.
  2. Accrue return on the account's starting balance.
  3. Apply every outgoing/incoming **Transfer** at its monthly amount. **Income** nodes inject funds; the **Costs** transfer depletes the chosen cash account.
- Negative balances are allowed and surfaced in the UI.
- Results:
  - Graph nodes show the **end-of-horizon** projected values.
  - A monthly breakdown table has one row per month with: month, starting balance, return, transfers in, transfers out, ending balance.
  - Rows are grouped by year in collapsible sections, with a sticky header and a year jump. No separate pagination.

### Short-term rating and Cash Reserve Allocation

- **Monthly Costs** = housing + food + transportation + utilities + insurance + subscriptions.
- **Cash Reserve** = combined balance of all cash and savings **Accounts**.
- **Emergency Target** is a user-editable number of months of Monthly Costs.
- **Savings Goals** are tracked outside the graph (not as accounts) to avoid double-counting.
- The user sets a saved **Priority Order** over the Emergency Fund and each Savings Goal.
- **Cash Reserve Allocation** is a non-destructive simulation: it walks the priority order, funding the Emergency Fund up to `Emergency Target × Monthly Costs` and each goal up to its target, until the reserve is exhausted.
- The dashboard shows: emergency fund percentage funded, goals fully saved for, goals not fully saved for, and **Total Coverage** = Cash Reserve ÷ Monthly Costs.
- If Monthly Costs = 0, show "add monthly costs" instead of dividing by zero.

### Long-term planner

- **Starting Portfolio** is derived from the balances of all **Investment Accounts** in the graph; there is no duplicate input. If none exist, show an empty state with a link to the account map and add a dashboard task.
- Current age defaults to 25; retirement age defaults to 65; both editable. If retirement age ≤ current age, show a validation error and do not render the projection.
- Inflation defaults to 2.5%, editable. **Retirement Income Target** is entered in today's dollars and grown by inflation to the retirement year: `target_at_retirement = income × (1 + inflation)^years_to_retirement`.
- Portfolio grows at a user-editable nominal annual rate of return. No tax is applied to annual returns. See `docs/adr/0002-withdrawal-time-taxation.md`.
- At retirement, annual gross withdrawal = portfolio × **Withdrawal Rate** (default 4%). Tax is deducted per account's `taxOnWithdrawal` flag at the **Effective Withdrawal Tax Rate** (default 0%).
- Withdrawals are drawn **equally/proportionally** across investment accounts in v1. Each account's balance decreases and its own rate of return keeps applying.
- Chart: x-axis age/year from current age to **age 100**, y-axis portfolio value. Post-retirement drawdown is shown.
- **Retirement Readiness** = first age where projected net retirement income meets or exceeds the inflation-adjusted Retirement Income Target. Mark that age on the chart.
- **Long-Term Rating**: On track (readiness ≤ retirement age), Needs attention (readiness > retirement age), At risk (never by age 100), Not enough data (missing prerequisites). Show the readiness age next to the label.

### Data export and import

- Export a single versioned JSON snapshot containing: schema version, export timestamp, profile values (ages, retirement inputs, inflation, withdrawal rate, withdrawal tax rate, emergency target), budget categories, accounts, transfers, savings goals, and priority order.
- The account-type JSON config is **not** exported; it ships with the app.
- Import validates shape and schema version. Unsupported version → clear error, no changes. Valid file → replace all local data after explicit confirmation; no merge.

### Learning support

- Short contextual explainers (tooltips/info panels) for Emergency Target, Withdrawal Rate, inflation, Tax-Advantaged Accounts, and the 4% rule, shown where those inputs appear. No separate lessons, CMS, or content pipeline in v1.

## Persistence

- One localStorage key: **`bppf`**, holding the full snapshot with a `schemaVersion` field.
- Debounced autosave after every change; no manual save button.
- On load, validate shape. Unknown/newer version → clear error with import/export or reset options; never silently discard data. No migration logic in v1.

## Architectural decisions

- `docs/adr/0001-non-destructive-what-if-simulations.md`
- `docs/adr/0002-withdrawal-time-taxation.md`
- `docs/adr/0003-json-configured-account-types.md`
- `docs/adr/0004-in-app-monthly-check-in.md`
- `docs/adr/0005-pure-domain-core-with-reactflow-adapter.md`

## Remaining questions and deferred work

- **Deferred**: richer retirement withdrawal simulation (e.g. tax-lot-aware or sequence-aware drawdown strategies) in a later version. v1 uses equal drawdown.
- **Deferred**: real text/email monthly check-in once a backend exists.
- **Deferred**: additional account types added through the JSON config.
- **Open**: landing-page copy and the video-tour content have not been supplied.
- **Open**: exact interaction for reordering priorities (drag-and-drop vs up/down controls).
- **Open**: behaviour if all cash accounts are deleted while the Costs node still exists.
- **Open**: whether future import versions should support merge, rather than replace-only.
