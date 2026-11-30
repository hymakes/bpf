# Scaffold, domain contracts, and snapshot storage

## What to build

The project boots as a React 18 + Vite + TypeScript + Tailwind app with the Neobrutalism UI setup and a green test harness. The pure domain layer defines the v1 data contracts, the JSON account-type configuration validates at runtime, and a full snapshot round-trips through the `bppf` localStorage key with debounced autosave. A missing, malformed, or newer-version snapshot produces a clear load error with a reset path; it is never silently discarded.

## Acceptance criteria

- [ ] The dev server, production build, and test script work from a clean install.
- [ ] Tailwind and Neobrutalism are configured; at least one Neobrutalism primitive renders in a smoke test.
- [ ] `src/domain/` has zero React or ReactFlow imports.
- [ ] Domain types cover Account, Account Type, Income, Costs, Transfer, Savings Goal, Priority Order, Profile, Budget Categories, and Snapshot.
- [ ] Account-type JSON contains Cash, Savings, 401k, HSA, Brokerage, and Roth IRA with `category`, `taxAdvantaged`, and a default `taxOnWithdrawal`; invalid config is rejected at load.
- [ ] `createEmptySnapshot()` uses schema version 1 and valid neutral defaults.
- [ ] Snapshot validation accepts a valid empty snapshot and rejects missing or wrong-typed fields with useful paths.
- [ ] `loadSnapshot` and `saveSnapshot` use only the `bppf` key; malformed JSON and unknown/newer schema versions return a typed load error.
- [ ] A debounced autosave hook persists a change once per settle window.
- [ ] No feature calculations beyond clearly labelled stubs.

## Implementation notes

Persisted shape to establish now (decision-rich; keep it in `src/domain/`):

```ts
type AccountTypeId = string

interface AccountTypeConfig {
  id: AccountTypeId
  label: string
  category: 'cash' | 'investment'
  taxAdvantaged: boolean
  defaultTaxOnWithdrawal: boolean
}

interface Account {
  id: string
  name: string
  accountTypeId: AccountTypeId
  balance: number
  annualRate: number
  taxOnWithdrawal: boolean
}

interface Income {
  id: string
  name: string
  monthlyAmount: number
}

type TransferEndpoint =
  | { kind: 'account'; id: string }
  | { kind: 'income'; id: string }
  | { kind: 'costs' }

interface Transfer {
  id: string
  source: TransferEndpoint
  destination: TransferEndpoint
  monthlyAmount: number
}

interface CostsState {
  included: boolean
  fundingAccountId: string | null
  previousFundingAccountId: string | null
}

interface SavingsGoal {
  id: string
  name: string
  targetAmount: number | null
  currentSaved: number
  targetDate: string | null
}

interface Budget {
  housing: number
  food: number
  transportation: number
  utilities: number
  insurance: number
  subscriptions: number
}

interface Profile {
  currentAge: number | null
  retirementAge: number
  inflationRate: number
  includeInflation: boolean
  includeOngoingTransfers: boolean
  withdrawalRate: number
  effectiveWithdrawalTaxRate: number
  emergencyTargetMonths: number
  retirementIncomeTarget: number
  lastReviewAt: string | null
}

interface Snapshot {
  schemaVersion: number
  profile: Profile
  budget: Budget
  accounts: Account[]
  incomes: Income[]
  transfers: Transfer[]
  costs: CostsState
  savingsGoals: SavingsGoal[]
  priorityOrder: string[]
}
```

- The Costs node is a singleton in `costs`, not an entry in `accounts`. The Costs edge is derived from `costs.fundingAccountId` plus Monthly Costs, not stored in `transfers`. Ticket 5 owns the lifecycle.
- `priorityOrder` always contains `EMERGENCY_FUND_ID`; goals are appended when created.
- `currentAge: null` means explicitly cleared. Skipping setup leaves the default 25.
- Account types live in JSON and are validated at load, per ADR-0003.
- Use a typed `SnapshotLoadError` union (`malformed` | `unsupported-version`) rather than throwing strings.
- Add a test that scans `src/domain/**` for React/ReactFlow imports so the boundary stays real.
- Dependencies: the stack is approved. Propose Vitest + Testing Library + jsdom as the test runner and confirm before installing; this is the only unapproved dependency choice. Neobrutalism installs its own shadcn/Tailwind dependencies.
- Use the Neobrutalism install flow from `docs/agent-briefs/README.md`. Configure the `@` alias to `src`.

## Test plan

- Snapshot round-trip through a fake localStorage.
- Empty snapshot validates; malformed and wrong-type snapshots fail with useful paths.
- Account-type config accepts the v1 file and rejects a bad category or missing field.
- Unknown/newer schema version returns `unsupported-version` and does not overwrite the stored value.
- Debounced autosave writes once after rapid changes.
- Domain boundary import scan.

## Out of scope

- Real views or graph UI (ticket 2).
- Setup, dashboard content, projection, allocation, or retirement math.
- Export/import UI (ticket 13); only the load-error reset path is here.
