import type { ReactNode } from 'react'
import { useSnapshot } from '@/app/SnapshotContext'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getIncomeOverAllocationWarnings } from '@/domain/accountMap'
import {
  resolveScenarioAccount,
  resolveScenarioIncome,
  resolveScenarioTransfer,
  type ProjectionScenario,
} from '@/domain/projectionScenario'
import type { Transfer, TransferEndpoint } from '@/domain/types'
import { formatCurrency, formatMonthly } from '@/lib/format'
import { AccountForm } from './AccountForm'
import { CostsPanel } from './CostsPanel'
import { IncomeForm } from './IncomeForm'
import { TransferForm } from './TransferForm'

export type MapTab = 'accounts' | 'income' | 'transfers' | 'costs'

export type MapSelection =
  | { kind: 'account'; id: string }
  | { kind: 'income'; id: string }
  | { kind: 'transfer'; id: string }
  | null

function EntityRow({
  label,
  editLabel,
  onEdit,
}: {
  label: ReactNode
  editLabel: string
  onEdit: () => void
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-base border-2 border-border bg-secondary-background p-2">
      <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
      <Button
        type="button"
        variant="neutral"
        size="xs"
        className="shrink-0"
        onClick={onEdit}
        aria-label={editLabel}
      >
        Edit
      </Button>
    </div>
  )
}

export function AccountMapSheet({
  open,
  onOpenChange,
  tab,
  onTabChange,
  selection,
  onSelectionChange,
  scenario = null,
  onScenarioChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  tab: MapTab
  onTabChange: (tab: MapTab) => void
  selection: MapSelection
  onSelectionChange: (selection: MapSelection) => void
  scenario?: ProjectionScenario | null
  onScenarioChange?: (scenario: ProjectionScenario) => void
}) {
  const { snapshot } = useSnapshot()

  const selectedAccount =
    selection?.kind === 'account'
      ? (snapshot.accounts.find((account) => account.id === selection.id) ??
        null)
      : null
  const selectedIncome =
    selection?.kind === 'income'
      ? (snapshot.incomes.find((income) => income.id === selection.id) ?? null)
      : null
  const selectedTransfer =
    selection?.kind === 'transfer'
      ? (snapshot.transfers.find(
          (transfer) => transfer.id === selection.id,
        ) ?? null)
      : null

  const overAllocations = getIncomeOverAllocationWarnings(snapshot)
  const incomeNameById = new Map(
    snapshot.incomes.map((income) => [income.id, income.name]),
  )
  const accountNameById = new Map(
    snapshot.accounts.map((account) => [account.id, account.name]),
  )

  function describeEndpoint(endpoint: TransferEndpoint): string {
    if (endpoint.kind === 'income') {
      return `Income: ${incomeNameById.get(endpoint.id) ?? endpoint.id}`
    }
    if (endpoint.kind === 'account') {
      return `Account: ${accountNameById.get(endpoint.id) ?? endpoint.id}`
    }
    return 'Costs'
  }

  function describeTransfer(transfer: Transfer): string {
    return `${describeEndpoint(transfer.source)} → ${describeEndpoint(
      transfer.destination,
    )}`
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} modal={false}>
      <SheetContent className="sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Financial graph</SheetTitle>
          <SheetDescription>
            Accounts, Income, and Transfers. Deleting a node also deletes its
            Transfers.
          </SheetDescription>
        </SheetHeader>

        <Tabs
          className="flex min-h-0 flex-1 flex-col gap-4 px-4 pb-4"
          value={tab}
          onValueChange={(value) => {
            onSelectionChange(null)
            onTabChange((value as MapTab) ?? 'accounts')
          }}
        >
          <TabsList className="shrink-0 flex-wrap">
            <TabsTrigger value="accounts">Accounts</TabsTrigger>
            <TabsTrigger value="income">Income</TabsTrigger>
            <TabsTrigger value="transfers">Transfers</TabsTrigger>
            <TabsTrigger value="costs">Costs</TabsTrigger>
          </TabsList>

          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-2 pb-2">
            <TabsContent value="accounts">
              <AccountForm
                account={selectedAccount}
                scenario={scenario}
                onScenarioChange={onScenarioChange}
              />

              <section className="grid gap-2">
                <h3 className="font-heading text-sm">Accounts</h3>
                {snapshot.accounts.length === 0 ? (
                  <p className="text-sm">No Accounts saved.</p>
                ) : (
                  snapshot.accounts.map((account) => {
                    const effective = resolveScenarioAccount(account, scenario)
                    return (
                      <EntityRow
                        key={account.id}
                        label={`${account.name} · ${formatCurrency(
                          effective.balance,
                        )}`}
                        editLabel={`Edit ${account.name}`}
                        onEdit={() =>
                          onSelectionChange({ kind: 'account', id: account.id })
                        }
                      />
                    )
                  })
                )}
              </section>
            </TabsContent>

            <TabsContent value="costs">
              <CostsPanel
                scenario={scenario}
                onScenarioChange={onScenarioChange}
              />
            </TabsContent>

            <TabsContent value="income">
              <IncomeForm
                income={selectedIncome}
                scenario={scenario}
                onScenarioChange={onScenarioChange}
              />

              <section className="grid gap-2">
                <h3 className="font-heading text-sm">Income</h3>
                {snapshot.incomes.length === 0 ? (
                  <p className="text-sm">No Income saved.</p>
                ) : (
                  snapshot.incomes.map((income) => {
                    const effective = resolveScenarioIncome(income, scenario)
                    return (
                      <EntityRow
                        key={income.id}
                        label={`${income.name} · ${formatMonthly(
                          effective.monthlyAmount,
                        )}`}
                        editLabel={`Edit ${income.name}`}
                        onEdit={() =>
                          onSelectionChange({ kind: 'income', id: income.id })
                        }
                      />
                    )
                  })
                )}
              </section>
            </TabsContent>

            <TabsContent value="transfers">
              <TransferForm
                transfer={selectedTransfer}
                scenario={scenario}
                onScenarioChange={onScenarioChange}
              />

              {overAllocations.length > 0 ? (
                <section className="grid gap-1">
                  {overAllocations.map((warning) => (
                    <p
                      key={warning.incomeId}
                      className="text-sm font-heading text-chart-2"
                    >
                      {incomeNameById.get(warning.incomeId) ??
                        warning.incomeId}{' '}
                      is over-allocated by {formatMonthly(warning.overage)}.
                    </p>
                  ))}
                </section>
              ) : null}

              <section className="grid gap-2">
                <h3 className="font-heading text-sm">Transfers</h3>
                {snapshot.transfers.length === 0 ? (
                  <p className="text-sm">No Transfers saved.</p>
                ) : (
                  snapshot.transfers.map((transfer) => {
                    const effective = resolveScenarioTransfer(
                      transfer,
                      scenario,
                    )
                    return (
                      <EntityRow
                        key={transfer.id}
                        label={`${describeTransfer(transfer)} · ${formatMonthly(
                          effective.monthlyAmount,
                        )}`}
                        editLabel={`Edit ${describeTransfer(transfer)}`}
                        onEdit={() =>
                          onSelectionChange({
                            kind: 'transfer',
                            id: transfer.id,
                          })
                        }
                      />
                    )
                  })
                )}
              </section>
            </TabsContent>
          </div>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
