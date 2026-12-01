# Blueprint Personal Finance

Blueprint Personal Finance is a personal-finance planning app covering monthly budgets, short-term savings goals, and long-term retirement planning.

## Language

**Account**:
A place the user holds money, with a balance and an annual rate of return. An **Account** can be a source or destination of a **Transfer**.
_Avoid_: Node, holding, bucket

**Account Type**:
A configured classification of an **Account** as cash or investment, with a fixed tax-advantaged property and a default withdrawal-tax treatment.
_Avoid_: Account category, account class

**Withdrawal Tax Treatment**:
Whether an **Account**'s retirement withdrawals are taxed at the **Effective Withdrawal Tax Rate**. Roth withdrawals are tax-free; HSA withdrawals are tax-free when the user marks them for qualified healthcare use.
_Avoid_: Tax status, withdrawal tax flag

**Investment Account**:
An **Account** held for retirement (401k, HSA, brokerage, Roth IRA). Cash and savings accounts are excluded.
_Avoid_: Retirement account, brokerage account

**Starting Portfolio**:
The combined balance of all **Investment Accounts** in the graph. It is the opening value used by the retirement planner.
_Avoid_: Current portfolio, net worth

**Monthly Costs**:
The sum of the user's monthly budget categories: housing, food, transportation, utilities, insurance, and subscriptions.
_Avoid_: Monthly burn rate, monthly expenses

**Cash Reserve**:
The combined balance of all cash and savings **Accounts**.
_Avoid_: Liquid savings, cash balance

**Emergency Target**:
The user-editable number of months of **Monthly Costs** that the **Cash Reserve** should cover. Defaults to 3 months.
_Avoid_: Emergency fund target, coverage goal

**Emergency Fund**:
The short-term target of **Emergency Target** months of **Monthly Costs**, funded by a **Cash Reserve Allocation**. It is neither a graph **Account** nor a **Savings Goal**.
_Avoid_: Emergency savings, emergency reserve

**Savings Goal**:
A named short-term savings target with a target amount, current amount saved, and optional target date. It is not a graph **Account**. Its current amount saved is progress tracking and does not reserve part of the **Cash Reserve**.
_Avoid_: Goal, savings target

**Priority Order**:
The user's saved ranking of the Emergency Fund and each **Savings Goal**, used to decide which item is funded first by a **Cash Reserve Allocation**.
_Avoid_: Importance, ranking

**Cash Reserve Allocation**:
A derived distribution of the **Cash Reserve** across the Emergency Fund and **Savings Goals**, in **Priority Order**, until the reserve is exhausted. Each **Savings Goal** is funded to its full target; its current amount saved does not affect the allocation. It is not an editable scenario.
_Avoid_: Cash simulation, reserve plan

**Total Coverage**:
The **Cash Reserve** divided by **Monthly Costs**, expressed in months.
_Avoid_: Runway, months of expenses

**Short-Term Rating**:
The dashboard view of a **Cash Reserve Allocation**: emergency fund percentage funded, fully funded goals, goals not fully funded, and **Total Coverage**.
_Avoid_: Short-term score, budget rating

**Retirement Income Target**:
The annual income the user wants at retirement, entered in today's dollars and grown by inflation to the age being tested when inflation is included. Defaults to annualized **Monthly Costs** when available.
_Avoid_: Retirement income, desired income

**Withdrawal Rate**:
The annual percentage of the current portfolio withdrawn at the start of each retirement year. Defaults to 4%.
_Avoid_: Safe withdrawal rate, draw rate

**Retirement Readiness**:
The first age at which projected net retirement income meets or exceeds the **Retirement Income Target** for that age.
_Avoid_: Retirement score, readiness rating

**Effective Withdrawal Tax Rate**:
The tax percentage applied at withdrawal to **Accounts** whose **Withdrawal Tax Treatment** is taxable. Defaults to 0%.
_Avoid_: Tax drag, capital gains rate

**Tax-Advantaged Account**:
A descriptive classification for an **Investment Account** that can offer tax-free qualified withdrawals: a Roth IRA, or an HSA when used for qualified healthcare costs. The classification alone does not make withdrawals tax-free; the **Account**'s **Withdrawal Tax Treatment** controls that. HSA withdrawals for other purposes are taxable.
_Avoid_: Tax-free account, Roth

**Income**:
A source-only participant that injects a fixed monthly amount into an **Account** through a **Transfer**. It has no balance and no rate of return.
_Avoid_: Salary, revenue, income node

**Costs**:
A sink that receives a **Transfer** from its **Costs Funding Account** when one is chosen, representing **Monthly Costs** leaving the user's cash. It has no balance and no rate of return.
_Avoid_: Expense node, spending node

**Costs Funding Account**:
The single cash **Account** whose **Transfer** funds the **Costs** node. It may be unset; when unset, the **Costs** are unfunded and no cash outflow applies.
_Avoid_: Source account, expense account

**Transfer**:
A directed monthly amount of money moved from an **Income** or **Account** to an **Account**, or from an **Account** to **Costs**. The same amount repeats each month of a **Projection**.
_Avoid_: Edge, payment, transaction

**Projection**:
A non-destructive what-if scenario over a user-chosen horizon in years, run inside the account map view. It applies every **Transfer** month by month and produces end-of-horizon values for the graph plus a month-by-month breakdown, without changing the user's saved data.
_Avoid_: Simulation, forecast

**What-If Mode**:
A projection state in the account map view where financial inputs — balances, rates, transfers, income, costs, and horizon — are editable without changing saved data. Reset restores the saved values.
_Avoid_: Scenario mode, simulation mode
