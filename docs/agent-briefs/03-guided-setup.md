# Guided setup, profile defaults, and derived dashboard tasks

## What to build

A new user can complete guided setup or skip any question and land on a dashboard that survives refresh. Setup collects budget categories, short-term Savings Goals, Accounts and their types, and the two ages. Defaults are applied, incomplete items become dashboard tasks with deep links, and setup can be reopened later.

## Acceptance criteria

- [ ] The Neobrutalism `Questionnaire` component drives setup; every question can be skipped.
- [ ] Budget categories include housing, food, transportation, utilities, insurance, and subscriptions; values are non-negative numbers.
- [ ] Savings Goals capture name, target amount, current amount saved, and an optional target date; users can add several or skip.
- [ ] Accounts capture name and Account Type from the JSON config; users can add several or skip.
- [ ] Defaults are current age 25, retirement age 65, and Emergency Target 3 months; all are editable.
- [ ] Skipping current age leaves 25. Explicitly clearing it stores `null` and creates the “Add current age” task.
- [ ] Completing setup sets `lastReviewAt`. Reopening setup preserves existing data and updates on save.
- [ ] The dashboard survives refresh and shows the Short-Term and Long-Term rating placeholders, budget donut, Cash Reserve placeholder, and task list.
- [ ] Derived tasks cover: add current age (only when cleared), add monthly costs when Monthly Costs is 0, add investment accounts when none exist, add a cash or savings Account when Monthly Costs > 0 and none exist, complete Savings Goals missing a target, and review the plan when the monthly check-in is due.
- [ ] Each task deep-links to the relevant form or section.
- [ ] The budget donut uses category totals and has a zero state.
- [ ] No allocation or rating math yet; those remain labelled placeholders.

## Implementation notes

- Use `Questionnaire`, `QuestionnaireItem`, `QuestionnaireSkip`, `QuestionnaireProgress`, and the related primitives. Read answers from the form's `FormData` in `onSubmit`. Do not build a bespoke wizard.
- Put the task derivation in a pure domain function, e.g. `deriveTasks(snapshot, now)`, returning typed tasks with an id, label, and deep-link target. The dashboard renders the list; it does not decide the rules.
- Use the Neobrutalism Chart component for the budget donut. This pulls in the chart dependency; confirm it as part of the Neobrutalism install.
- Deep links should carry enough information to open the right form section. If routing uses `react-router-dom`, use a path plus a section query or hash.
- `lastReviewAt` is set when setup finishes, including the skip-all path. Ticket 12 consumes it.
- The Long-Term Rating placeholder must not imply readiness before ticket 11.
- Use `Card`, `Input`, `Label`, `Select`, `Button`, `Badge`, `Progress`, `Empty`, and `Alert` for the dashboard sections.

## Test plan

- Task derivation for every listed condition, including the cleared-age case and the zero-Monthly-Costs case.
- Setup skip-all persists a valid snapshot and reopens without data loss.
- Clearing current age sets `null`; skipping leaves 25.
- Budget totals drive the donut data; zero categories produce the zero state.
- Deep links route to the expected form or section.
- Refresh keeps dashboard state.

## Out of scope

- Real Short-Term and Long-Term ratings (tickets 9 and 11).
- Cash Reserve Allocation.
- Costs Funding Account and Retirement Income Target tasks owned by later tickets.
- The monthly check-in prompt (ticket 12).
