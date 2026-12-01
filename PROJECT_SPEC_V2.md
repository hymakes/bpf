# Project Spec v2: Blueprint Personal Finance

This supersedes `PROJECT_SPEC.md` as the working specification. The original file is preserved for history. Domain terms used here are defined in `GLOSSARY.md`; architectural decisions are recorded in `docs/adr/`.

## Objective

Build a web app that people can use for short-term and long-term financial planning while also learning personal finance along the way. Short-term planning covers monthly budget, short-term savings goals, and emergency coverage. Retirement planning projects when the user can retire by modelling asset values, rate of return, inflation, and taxes at withdrawal. Users can view all income, accounts, and transfers in an interactive graph, and run non-destructive what-if projections in the account map view.

App name: **Blueprint Personal Finance**. Local persistence key: **`bppf`**.

## Preserved foundations

- **Tech stack**: React 18, Vite, TypeScript, TailwindCSS; Neobrutalism UI components (https://www.neobrutalism.dev/docs); ReactFlow for the account map (https://reactflow.dev/learn); browser localStorage for persistence.
- **Coding standards**: use existing components and Neobrutalism UI components when able; components have a single responsibility; all math/computation lives outside UI components; use Tailwind CSS instead of CSS files.
- **Project structure**: `src/` application source, `tests/` unit and integration tests, `docs/` documentation.
- **Boundaries**: always run tests before commits and follow naming conventions; ask first before database schema changes or adding dependencies; never commit secrets or edit `node_modules/`.
- **Architecture**: pure domain core in `src/domain/` with no React/ReactFlow imports; ReactFlow nodes/edges are a thin rendering adapter. See `docs/adr/0005-pure-domain-core-with-reactflow-adapter.md`.

## Domain model

See `GLOSSARY.md` for canonical definitions. Key concepts: **Account**, **Account Type**, **Investment Account**, **Cash Reserve**, **Income**, **Costs**, **Costs Funding Account**, **Transfer**, **Monthly Costs**, **Emergency Target**, **Emergency Fund**, **Savings Goal**, **Priority Order**, **Cash Reserve Allocation**, **Total Coverage**, **Short-Term Rating**, **Starting Portfolio**, **Retirement Income Target**, **Withdrawal Rate**, **Effective Withdrawal Tax Rate**, **Tax-Advantaged Account**, **Withdrawal Tax Treatment**, **Retirement Readiness**, **Projection**, **What-If Mode**.

## User flow

### Landing page

- Neobrutalist layout with a grid structure.
- Standard hero section with a **Start planning** CTA. The CTA starts guided setup when no saved profile exists; otherwise it opens the dashboard.
- Space for a video tour of the app. Until a tour URL is supplied, show a styled “tour coming soon” panel. The panel takes one external embed URL, loads only on click, and never autoplays.
- Space for features and reasons to use the app. Copy is drafted in-app in a plain-spoken, trustworthy tone and can be replaced without changing the page structure.
- Short inline explainers for key finance concepts appear where those concepts are used in the app.

### Guided setup for new users

- Use the Questionnaire component from Neobrutalism UI components.
- Collect monthly budget categories: housing, food, transportation, utilities, **insurance**, and subscriptions.
- Collect short-term savings goals (house, car, etc.): name, target amount, current amount saved, optional target date.
- Collect the user's accounts and their types.
- Defaults: **current age 25**, **retirement age 65**. Both are editable.
- Users can skip any question. Skipped items get neutral values (budget categories 0, no goals, no accounts); nothing blocks access to the dashboard. Incomplete items become dashboard tasks. Skipping the current-age question leaves the default age of 25; the “Add current age” task appears only if the user explicitly clears the field.
- Setup can be reopened from the dashboard at any time.

### Dashboard

- Shows a **Short-Term Rating** and a **Long-Term Rating**.
- Shows a list of **derived tasks** based on current state:
  - Add current age (only if cleared by the user)
  - Add monthly costs when Monthly Costs = 0
  - Add investment accounts when none exist
  - Add a cash or savings account when Monthly Costs > 0 and no cash or savings Accounts exist
  - Choose a Costs Funding Account when Monthly Costs > 0, the Costs node is unfunded, and a cash or savings account exists
  - Restore the deleted Costs node when Monthly Costs > 0 and it is not included in the graph
  - Add a Retirement Income Target when it is 0
  - Complete savings goals missing a target
  - Review your plan when the monthly check-in is due
- Shows the budget broken into categories in a donut graph.
- Allows any values to be edited from here (deep-linking to the relevant form).
- Shows a **Cash Reserve** section with total cash reserve, emergency fund percentage funded, fully funded goals, goals not fully funded, and **Total Coverage**. Each Savings Goal row shows **Saved so far** and **Covered by allocation** as separate labels.
- Links to the account map view.
- Monthly in-app check-in prompt when 30 days have elapsed since `lastReviewAt`. `lastReviewAt` is initialized when setup completes and reset when the check-in is completed. The prompt can be dismissed for the current session only; dismissal does not change `lastReviewAt`, so it reappears on a later load until completed. No text/email delivery in v1. See `docs/adr/0004-in-app-monthly-check-in.md`.

### Account map view

- Directed graph of the user's income, costs, and accounts using ReactFlow.
- The account map view is where Projection and What-If Mode are run; they are not a separate top-level view.
- **Account node**: name, type, current balance, editable annual rate of return, and `taxOnWithdrawal` flag for Investment Accounts.
- **Income node**: special source node with name and monthly amount only — no balance, rate, or tax fields. Its monthly amount caps its total outgoing Transfers. If outgoing Transfers exceed it, show a visible validation warning but still run the projection with the actual transfer amounts.
- **Costs node**: special sink node representing **Monthly Costs** leaving a cash account. Its amount is derived from budget categories, not entered on the graph.
- **Transfer edge**: source **Income** or **Account** → destination **Account**, with a positive monthly amount. The **Costs edge** is a special Transfer from the Costs Funding Account to the Costs node. No self-transfers; cycles between accounts are allowed; negative balances are surfaced in projections rather than blocked.
- The Costs node has at most one cash **Account** chosen as its **Costs Funding Account**. When one is chosen, the edge amount stays synced with Monthly Costs.
- If no funder is chosen, the Costs node stays visible in an unfunded state: no Costs transfer exists, the projection applies no Costs outflow, and the UI surfaces a warning rather than silently producing wrong numbers.
- Add/edit/delete happens through a side-panel form, not inline canvas editing. Deleting a node removes its connected transfers; deleting a transfer leaves nodes intact.
- Node positions are auto-laid-out and are not persisted or exported. Dragging, if used, is view-only and resets on reload.
- Deleting the Costs Funding Account clears the funder, removes the Costs transfer, and leaves the Costs node unfunded. The dashboard gains a task to add or choose a cash account. No other cash account is auto-selected, even if one exists.
- The Costs node itself can be deleted. When deleted, it is absent from the graph, no Costs outflow is applied, and a dismissable warning explains that Monthly Costs are not included in projections.
- A deleted Costs node can be restored from the side panel or from the warning. Restoration reuses the previous Costs Funding Account when it still exists and is still a cash Account; otherwise the restored node is unfunded. A dashboard task remains until the node is restored, even after the warning is dismissed.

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

### Projection and What-If Mode (inside the account map view)

- Projection and What-If Mode live inside the account map view, not on a separate page.
- The user chooses a projection horizon in **years**: default 10, min 1, max 60.
- **What-If Mode**: editable in the scenario: account balances, annual rates, Transfer amounts, Income monthly amounts, Monthly Costs as a single total, and horizon. Fixed: names, account types, node identities, and tax flags. Editing Monthly Costs as a single total keeps the Costs edge synced, but does not edit the budget categories. Saved data is never changed; a **Reset** button restores all real values. See `docs/adr/0001-non-destructive-what-if-simulations.md`.
- Monthly mechanics:
  1. Convert each account's annual rate to an effective monthly rate: `(1 + r)^(1/12) - 1`.
  2. Accrue return on the account's starting balance.
  3. Apply every outgoing/incoming **Transfer** at its monthly amount. **Income** nodes inject funds; the **Costs** transfer depletes the chosen cash account.
- Negative balances are allowed and surfaced in the UI.
- Results:
  - Graph nodes show the **end-of-horizon** projected values.
  - A monthly breakdown table shows one aggregate row per month with: month, starting balance, return, transfers in, transfers out, ending balance. Each month row can be expanded to show the same columns per account; account breakdowns are collapsed by default.
  - Rows are grouped by year in collapsible sections, with a sticky header and a year jump. No separate pagination.

### Short-term rating and Cash Reserve Allocation

- **Monthly Costs** = housing + food + transportation + utilities + insurance + subscriptions.
- **Cash Reserve** = combined balance of all cash and savings **Accounts**.
- **Emergency Target** is a user-editable number of months of Monthly Costs. It defaults to 3 months.
- **Savings Goals** are tracked outside the graph (not as accounts) to avoid double-counting.
- The user sets a saved **Priority Order** over the Emergency Fund and each Savings Goal. New users start with the Emergency Fund first, followed by Savings Goals in creation order.
- Reordering uses up/down controls, not drag-and-drop. The Emergency Fund is always present in the list and can be moved. New Savings Goals are appended to the bottom; deleting a goal removes it from the order.
- **Cash Reserve Allocation** is derived from saved data: it walks the priority order, funding the Emergency Fund up to `Emergency Target × Monthly Costs` and each goal up to its full target, until the reserve is exhausted. Each goal’s current amount saved is progress-only and does not affect the allocation.
- A Savings Goal without a target amount is excluded from the allocation until a target is set; the dashboard task remains.
- Cash Reserve Allocation is not an editable scenario in v1. It visualizes how much of the Emergency Fund and Savings Goals the current Cash Reserve can fund right now.
- The dashboard shows: emergency fund percentage funded, fully funded goals, goals not fully funded, and **Total Coverage** = Cash Reserve ÷ Monthly Costs.
- If Monthly Costs = 0, show "add monthly costs" instead of dividing by zero.

### Retirement planner

- **Starting Portfolio** is derived from the balances of all **Investment Accounts** in the graph; there is no duplicate input. If none exist, show an empty state with a link to the account map and add a dashboard task.
- Current age defaults to 25; retirement age defaults to 65; both editable. Current age is limited to 18–99; retirement age is limited to `current age + 1` through 100. Values outside these ranges are validation errors, and the projection does not render.
- Inflation defaults to 2.5%, editable. Inflation applies only to the retirement planner; it does not affect the account-map Projection, Cash Reserve Allocation, or budget. **Retirement Income Target** is entered in today's dollars. While the target is unset (0), it shows and uses a live default of `Monthly Costs × 12` when Monthly Costs > 0, recomputing as Monthly Costs change; otherwise the default is 0. Once the user saves a non-zero target it becomes user-owned; clearing it back to 0 restores the live default. A target of 0 counts as missing. When **Include inflation** is on (default), the target is grown to the age being tested: `target_at_age = income × (1 + inflation)^(age − current_age)`. When off, the target stays in today's dollars. The planner’s inputs are saved profile values, not a separate What-If scenario.
- Each Investment Account grows at its own editable annual rate of return; there is no separate planner-level rate. No tax is applied to annual returns. See `docs/adr/0002-withdrawal-time-taxation.md`.
- An **Include ongoing transfers** toggle lets the user choose whether the planner applies monthly Transfers that touch Investment Accounts during the accumulation phase. It defaults off and is disabled when no eligible transfers exist. When on, every Transfer whose source or destination is an Investment Account is applied monthly until the planned retirement age; investment-to-investment transfers affect both accounts, and transfers that only touch cash, income, or costs do not affect the retirement portfolio. When off, only the Starting Portfolio grows.
- At each retirement year, annual gross withdrawal = current portfolio × **Withdrawal Rate** (default 4%). The withdrawal is taken at the start of the year; the year's return then applies to the remaining balance. Tax is deducted per account's `taxOnWithdrawal` flag at the **Effective Withdrawal Tax Rate** (default 0%).
- Withdrawals are drawn in equal dollar shares across investment accounts in v1. If an account cannot cover its share, take its remaining balance and redistribute the shortfall equally among the other accounts with balances, repeating until the total withdrawal is met or all accounts are exhausted. Each account's balance decreases and its own rate of return keeps applying.
- Chart: x-axis age/year from current age to **age 100**, y-axis portfolio value. Post-retirement drawdown is shown.
- **Retirement Readiness** = first age where projected net retirement income meets or exceeds the target for that age (inflation-adjusted when **Include inflation** is on). Mark that age on the chart.
- **Long-Term Rating**: On track (readiness ≤ retirement age), Needs attention (readiness > retirement age but ≤ 100), At risk (never ready by age 100 or zero portfolio), Not enough data (missing current age, retirement age, Retirement Income Target, or Investment Accounts). Show the readiness age next to the label.

### Data export and import

- Export a single versioned JSON snapshot containing: schema version, export timestamp, profile values (ages, retirement inputs, inflation and its include toggle, ongoing-transfers toggle, withdrawal rate, withdrawal tax rate, emergency target), budget categories, accounts, transfers, savings goals, priority order, and check-in state (`lastReviewAt`).
- The account-type JSON config is **not** exported; it ships with the app.
- Import validates shape and schema version. Unsupported version → clear error, no changes. Valid file → replace all local data after explicit confirmation; no merge.
- Replace-only is the permanent v1 import contract. Merge is not planned. Any future merge would be a separate feature with its own explicit UX and schema version, not a hidden import option.

### Learning support

- Short contextual explainers (tooltips/info panels) for Emergency Target, Withdrawal Rate, inflation, Tax-Advantaged Accounts, and the 4% rule as a starting heuristic, shown where those inputs appear. No separate lessons, CMS, or content pipeline in v1.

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

## Implementation plan

See `docs/implementation-plan.md`. It follows a **skeleton-first** approach: Phase 0 proves the routes, data contracts, persistence, test harness, and domain/adapter boundary with stubs before later phases fill in feature slices.

## Remaining questions and deferred work

No open questions remain. The items below are deliberately deferred.

- **Deferred**: richer retirement withdrawal simulation (e.g. tax-lot-aware or sequence-aware drawdown strategies) in a later version. v1 uses equal drawdown.
- **Deferred**: real text/email monthly check-in once a backend exists.
- **Deferred**: additional account types added through the JSON config.
- **Deferred**: final landing-page copy and video-tour content; v1 ships draft copy and a placeholder video panel.
