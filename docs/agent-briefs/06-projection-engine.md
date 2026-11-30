# Projection engine and end-of-horizon account map

## What to build

The user can run a Projection over a chosen horizon inside the account map. Each month, every Account earns its own return on its starting balance, then every Transfer applies. Income injects funds, the Costs edge depletes its funder, negative balances are allowed and surfaced, and the graph nodes display end-of-horizon values.

## Acceptance criteria

- [ ] The horizon control defaults to 10 years, accepts 1–60, and rejects values outside that range.
- [ ] The engine converts each Account's annual rate to an effective monthly rate with `(1 + r)^(1/12) - 1`.
- [ ] Each month applies return to the starting balance first, then applies all Transfers at their monthly amounts.
- [ ] Income Transfers add to their destination Account.
- [ ] The Costs edge subtracts from its Costs Funding Account when funded; an unfunded or deleted Costs node applies no outflow and the existing warning remains visible.
- [ ] All Transfers in a month are applied from the post-return balances in one deterministic pass, so input order does not change the result.
- [ ] Negative Account balances are allowed, computed correctly, and shown as negative in the UI.
- [ ] Account nodes show end-of-horizon projected balances with a clear label such as “Projected value in 10 years”.
- [ ] Saved data is never mutated by running a projection.
- [ ] The engine returns per-account monthly rows, aggregate monthly rows, and end balances so the breakdown table can be built next without re-running different math.
- [ ] Unit tests cover the formula and the monthly ordering.

## Implementation notes

- Put the engine in `src/domain/projection.ts`. Keep it pure and independent of ReactFlow.
- Design the input as a normalized `ProjectionInput` containing accounts with resolved rates, incomes, Transfers, the resolved Costs edge, and the horizon. Ticket 8 will build the same input from scenario overrides, so do not couple the engine to the raw snapshot.
- Compute month deltas in a single pass:
  1. Starting balance per Account.
  2. Return per Account.
  3. Sum all Transfer deltas from the post-return balances.
  4. Ending balance per Account.
- A missing source Account or Income should be ignored defensively, but validation should prevent it in normal use.
- Keep currency and percentage formatting in a shared formatting module, not in the engine.
- UI: a Neobrutalism `Input` or `Slider` plus `Button` for the horizon in the account-map toolbar. Node labels read from the projection result passed through the adapter.
- Surface negative balances with a `Badge` or destructive Alert styling on the node and in the summary.
- Do not build the monthly table in this ticket beyond returning the data.

## Test plan

- Effective monthly rate matches a hand-computed value for several annual rates, including 0.
- One Account with no Transfers grows correctly over 1, 10, and 60 years.
- Income injection increases the destination Account.
- A funded Costs edge decreases the funder.
- Multiple Transfers, including an Account-to-Account cycle, produce the same result under different input orders.
- Negative balances are allowed and reported.
- Unfunded Costs applies no outflow.
- Horizon bounds reject 0 and 61.
- Running a projection leaves the snapshot deep-equal.

## Out of scope

- The monthly breakdown table (ticket 7).
- What-If overrides and reset (ticket 8).
- The retirement planner, which uses its own projection.
