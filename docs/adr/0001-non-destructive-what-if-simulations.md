# Non-destructive what-if simulations

Projection is a read-only scenario inside the account map view: financial graph inputs can be edited inside the scenario, but saved account data is never mutated, and Reset restores the real values. Cash Reserve Allocation is not a scenario; it is derived from the saved Cash Reserve to visualize how much of the Emergency Fund and Savings Goals the user can fund right now. We chose this over direct manipulation because the graph is the user's source of truth for actual finances; accidentally compounding a what-if into saved data would corrupt it. The trade-off is an extra scenario layer and a Reset control in the UI.

**Amendment (2026-11-30):** An earlier version made Cash Reserve Allocation a read-only scenario too. It is now derived-only; only Projection has a What-If Mode.
