# Retirement Readiness and Long-Term Rating

## What to build

The retirement planner tells the user the first age at which projected net retirement income meets the target for that age, marks it on the chart, and summarises the plan with a Long-Term Rating. Missing inputs are named with a deep link instead of producing a misleading number.

## Acceptance criteria

- [ ] Retirement Readiness is the first age where projected net retirement income meets or exceeds the Retirement Income Target for that age, inflation-adjusted when Include inflation is on.
- [ ] The readiness age is marked on the chart and shown next to the Long-Term Rating.
- [ ] Long-Term Rating is “On track” when readiness ≤ retirement age.
- [ ] Long-Term Rating is “Needs attention” when readiness > retirement age and ≤ 100.
- [ ] Long-Term Rating is “At risk” when the plan is never ready by age 100 or the portfolio is zero.
- [ ] Long-Term Rating is “Not enough data” when current age, retirement age, an effective Retirement Income Target, or Investment Accounts are missing.
- [ ] The “Not enough data” state names the missing input and deep-links to the place to fix it.
- [ ] Out-of-range ages and other validation errors suppress the projection, readiness, and rating.
- [ ] The dashboard shows the Long-Term Rating and readiness age.
- [ ] The rating and readiness are deterministic and unit tested.

## Implementation notes

- Add pure selectors in the retirement domain: `retirementReadiness(series, effectiveTarget, includeInflation, currentAge)` and `longTermRating(readiness, retirementAge, portfolio, missingInputs)`.
- Consume the yearly series returned by ticket 10. Do not recompute portfolio math in the rating selector.
- Use the same effective-target selector as the planner: saved non-zero target, otherwise live default `Monthly Costs × 12`, otherwise missing.
- “At risk” for a zero portfolio applies even if readiness is technically at the current age; make the zero-portfolio check explicit.
- Chart marker: use the chart library's reference line or reference dot component. Keep the marker data in the view model.
- Use Neobrutalism `Badge` for the rating, `Alert` for missing-data guidance, and `Card` for the dashboard summary. Do not use colour alone to communicate the rating.
- Deep links should open the exact input, matching the task deep-link pattern from ticket 3.

## Test plan

- Readiness at the retirement age exactly → On track.
- Readiness one year after retirement → Needs attention.
- Never ready by 100 → At risk.
- Zero portfolio → At risk.
- Each missing input produces Not enough data and names the right field.
- Inflation on shifts the target and can change readiness; inflation off keeps today's dollars.
- Out-of-range ages suppress everything.
- Chart marker data matches the readiness age.
- Dashboard displays the same rating as the planner.

## Out of scope

- Changes to the projection or drawdown math (ticket 10).
- Explainers (ticket 15).
- Scenario-based ratings.
