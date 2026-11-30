# Non-destructive what-if simulations

Projection and Cash Reserve Allocation are read-only scenarios: every input can be edited inside the scenario, but saved account data is never mutated, and Reset restores the real values. We chose this over direct manipulation because the graph is the user's source of truth for actual finances; accidentally compounding a what-if into saved data would corrupt it. The trade-off is an extra scenario layer and a Reset control in the UI.
