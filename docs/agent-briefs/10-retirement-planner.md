# Retirement planner: portfolio growth, drawdown, and chart

## What to build

The retirement planner projects the Starting Portfolio from Investment Accounts to age 100, including accumulation, optional ongoing Transfers, inflation-adjusted income targets, start-of-year withdrawals, per-account withdrawal tax, and equal-share drawdown with shortfall redistribution. A chart shows portfolio value from the current age through drawdown.

## Acceptance criteria

- [ ] Starting Portfolio is the sum of all Investment Account balances; there is no duplicate input.
- [ ] With no Investment Accounts, the planner shows an empty state with a link to the account map.
- [ ] Current age defaults to 25 and accepts 18–99. Retirement age defaults to 65 and accepts current age + 1 through 100. Out-of-range values are validation errors that suppress the projection.
- [ ] Inflation defaults to 2.5%, is editable, and has an Include inflation toggle that defaults on. Inflation affects only the retirement planner.
- [ ] Retirement Income Target is entered in today's dollars. A saved non-zero value wins; while it is 0 it uses a live default of `Monthly Costs × 12` when Monthly Costs > 0, otherwise 0. Clearing back to 0 restores the live default.
- [ ] The Include ongoing transfers toggle defaults off and is disabled when no eligible Transfers exist.
- [ ] When the toggle is on, every Transfer whose source or destination is an Investment Account applies monthly until the planned retirement age. Investment-to-investment Transfers affect both Accounts. Transfers that only touch cash, Income, or Costs do not affect the retirement portfolio.
- [ ] Each Investment Account grows at its own annual rate; annual returns are never taxed.
- [ ] At each retirement year, gross withdrawal = current portfolio × Withdrawal Rate (default 4%), taken at the start of the year. The year's return then applies to the remaining balance.
- [ ] Withdrawals are drawn in equal dollar shares across Investment Accounts. If an Account cannot cover its share, take its remaining balance and redistribute the shortfall equally among the other Accounts with balances, repeating until the total withdrawal is met or all Accounts are exhausted.
- [ ] Tax is deducted per Account's Withdrawal Tax Treatment at the Effective Withdrawal Tax Rate (default 0%). Net retirement income is gross withdrawal minus tax.
- [ ] The chart x-axis runs from current age to 100 and the y-axis is portfolio value; post-retirement drawdown is visible.
- [ ] The planner inputs are saved profile values, not a What-If scenario, and autosave.
- [ ] The dashboard shows “Add a Retirement Income Target” when the effective target is 0.
- [ ] Readiness and rating remain placeholders until ticket 11.

## Implementation notes

- Put the math in `src/domain/retirement.ts`, pure and unit-testable. Return a yearly series with at least `{ age, startingPortfolio, grossWithdrawal, tax, netIncome, endingPortfolio, perAccount }` so ticket 11 can compute readiness and rating without re-running different math.
- Accumulation: loop years from current age to retirement age, applying 12 monthly returns per Account. If ongoing Transfers are on, apply eligible Transfers monthly using the same delta approach as the account-map Projection.
- Drawdown, per retirement year:
  1. Gross target = portfolio × withdrawal rate.
  2. Allocate equal shares across Accounts with balances.
  3. If an Account has less than its share, take its balance and redistribute the shortfall equally among the remaining Accounts with balances; repeat.
  4. Tax each Account's withdrawal at the effective rate when its `taxOnWithdrawal` is true.
  5. Apply each Account's annual return to its remaining balance.
- Clarify the order in tests: withdrawal at the start of the year, then return. Do not apply a full year's return before withdrawing.
- Inflation target: `targetAtAge = target × (1 + inflation) ^ (age − currentAge)` when included; otherwise the target stays flat.
- Use the effective target selector (saved value or live default) in one place so the planner, chart, and ticket 11 agree.
- Chart with the Neobrutalism Chart component. The x-axis is age, not month. Keep the chart data in a view model.
- Use `Input`, `Label`, `Switch`, `Select`, `Alert`, `Card`, `Empty`, and `Button` from Neobrutalism.
- The “Add a Retirement Income Target” task joins the existing task engine from ticket 3.

## Test plan

- Starting Portfolio sums Investment Accounts only.
- Per-account growth at distinct rates over multiple years.
- Inflation target on and off; target default live from Monthly Costs and restoration after clearing.
- Ongoing transfers off has no effect; on, income-to-investment and investment-to-investment apply; cash-to-cash is ignored.
- Withdrawal at the start of the year, then return.
- Equal-share drawdown across Accounts.
- Shortfall redistribution when one Account cannot cover its share, including repeated rounds.
- Tax per Account with mixed tax flags and a non-zero rate.
- Portfolio exhaustion and zero portfolio.
- Age bounds: current age 17/100, retirement age current age, retirement age 101.
- Chart series runs to age 100.
- Inputs persist and do not mutate when only viewing.

## Out of scope

- Retirement Readiness and Long-Term Rating (ticket 11).
- Explainers for Withdrawal Rate, inflation, and the 4% rule (ticket 15).
- What-If scenarios for the planner; its inputs are saved values (ADR-0001).
