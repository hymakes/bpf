# Taxes apply at withdrawal, not to returns

Retirement taxes are applied only to withdrawals, controlled by an editable per-account `taxOnWithdrawal` flag and an effective withdrawal tax rate that defaults to 0%; annual portfolio returns are never taxed. We rejected a flat tax drag on returns because it hides the difference between Roth/HSA and taxable accounts and misrepresents when tax is actually paid. The cost is more complex planner math: tax treatment must be tracked per account through drawdown.
