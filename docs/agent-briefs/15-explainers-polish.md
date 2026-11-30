# Learning explainers and UX polish

## What to build

Short contextual explainers teach the key finance concepts where the user meets them. Across the app, empty, warning, and error states are consistent, warnings are visible without blocking, and the main flows work with a keyboard and on mobile.

## Acceptance criteria

- [ ] Contextual explainers appear for Emergency Target, Withdrawal Rate, inflation, Tax-Advantaged Accounts, and the 4% rule as a starting heuristic.
- [ ] Each explainer appears next to the input or concept it explains, not in a separate lessons area.
- [ ] Explainer copy lives in one replaceable content module and uses plain language.
- [ ] Empty states exist for the account map, retirement planner, budget donut, savings goals, and task list.
- [ ] Warning states are visible and non-blocking: Income over-allocation, unfunded or deleted Costs, negative projected balances, and missing retirement data.
- [ ] Error states are clear and actionable: invalid inputs, bad local snapshot, unsupported import version.
- [ ] Forms have associated labels, error text is announced, dialogs manage focus, and all controls are keyboard reachable.
- [ ] The main flows are usable on a mobile viewport and on desktop.
- [ ] Neobrutalist spacing, borders, shadows, and typography are consistent across views.
- [ ] No new CSS files beyond the Tailwind entry and generated theme tokens.

## Implementation notes

- Create a shared `InfoTip` component around Neobrutalism `Tooltip`, `Popover`, or `HoverCard`, with an accessible trigger label. Use `Accordion` inside panels where a tooltip would be too small.
- Keep the explainer content in `src/content/explainers.ts`, keyed by concept. The 4% rule copy must call it a starting heuristic, not a guarantee.
- Tax-Advantaged Account copy must distinguish the descriptive classification from the Account's Withdrawal Tax Treatment; an HSA is only tax-free for qualified healthcare use.
- Audit every view for empty, warning, and error coverage. Reuse `Alert`, `Badge`, `Empty`, and `Card` rather than inventing new patterns.
- Keyboard pass: tab order, visible focus, Escape closes dialogs and sheets, arrow keys or buttons for the Priority Order, no keyboard traps.
- Mobile pass: the account-map side panel becomes a full-height sheet; tables scroll horizontally without breaking the sticky header.
- Run an automated accessibility check if one is already available; otherwise add focused tests for labels, roles, and focus behaviour.
- Do not add a content pipeline, CMS, or separate lessons feature.

## Test plan

- Each explainer renders at its input or concept location.
- The 4% rule copy is labelled as a heuristic.
- Empty, warning, and error states render for each listed case.
- Dialog and sheet focus behaviour is correct; Escape closes.
- Priority Order is operable without a pointer.
- Main flows pass at a mobile viewport width.
- No new CSS files are added.

## Out of scope

- CMS, lessons, or content authoring tools.
- Final marketing copy.
- New financial features.
