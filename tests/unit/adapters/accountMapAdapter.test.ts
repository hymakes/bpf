import { describe, expect, it } from 'vitest'
import { toReactFlowElements } from '@/adapters/reactflow/accountMapAdapter'
import { buildAccountMap } from '@/domain/accountMap'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Account, Snapshot } from '@/domain/types'

function populatedSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.incomes = [
    { id: 'salary', name: 'Salary', monthlyAmount: 5000 },
  ]
  snapshot.accounts = [
    {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0,
      taxOnWithdrawal: false,
    },
    {
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  snapshot.transfers = [
    {
      id: 'salary-to-checking',
      source: { kind: 'income', id: 'salary' },
      destination: { kind: 'account', id: 'checking' },
      monthlyAmount: 1500,
    },
  ]
  snapshot.budget.housing = 1200
  snapshot.budget.food = 300
  snapshot.costs = {
    included: true,
    fundingAccountId: 'checking',
    previousFundingAccountId: null,
  }

  return snapshot
}

describe('toReactFlowElements', () => {
  it('maps the display model to typed ReactFlow nodes and edges', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()))

    expect(flow.nodes.map((node) => [node.id, node.type])).toEqual([
      ['income:salary', 'income'],
      ['account:checking', 'account'],
      ['account:retirement', 'account'],
      ['costs', 'costs'],
    ])
    expect(flow.nodes[1].data).toMatchObject({
      name: 'Checking',
      accountTypeLabel: 'Cash',
      category: 'cash',
      balance: 2500,
    })
    expect(flow.nodes[3].data).toMatchObject({
      monthlyCosts: 1500,
      funded: true,
      fundingAccountName: 'Checking',
    })

    expect(flow.edges).toEqual([
      expect.objectContaining({
        id: 'transfer:salary-to-checking',
        source: 'income:salary',
        target: 'account:checking',
        label: '$1,500/mo',
        data: { monthlyAmount: 1500, derived: false, transferId: 'salary-to-checking' },
      }),
      expect.objectContaining({
        id: 'costs-edge',
        source: 'account:checking',
        target: 'costs',
        label: '$1,500/mo',
        data: { monthlyAmount: 1500, derived: true, transferId: null },
      }),
    ])
  })

  it('marks an unfunded Costs node and draws no Costs edge', () => {
    const snapshot = populatedSnapshot()
    snapshot.costs.fundingAccountId = null

    const flow = toReactFlowElements(buildAccountMap(snapshot))
    const costs = flow.nodes.find((node) => node.id === 'costs')

    expect(costs?.data).toMatchObject({
      monthlyCosts: 1500,
      funded: false,
      fundingAccountName: null,
    })
    expect(flow.edges.map((edge) => edge.id)).not.toContain('costs-edge')
  })

  it('lays out layers left to right and rows in insertion order', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()))
    const positions = new Map(flow.nodes.map((node) => [node.id, node.position]))

    expect(positions.get('income:salary')).toEqual({ x: 0, y: 0 })
    expect(positions.get('account:checking')).toEqual({ x: 320, y: 0 })
    expect(positions.get('account:retirement')).toEqual({ x: 320, y: 160 })
    expect(positions.get('costs')).toEqual({ x: 640, y: 0 })
  })

  it('ignores any position data left on persisted accounts', () => {
    const snapshot = populatedSnapshot()
    ;(snapshot.accounts[0] as Account & {
      position?: { x: number; y: number }
    }).position = { x: 999, y: 999 }

    const flow = toReactFlowElements(buildAccountMap(snapshot))
    const checking = flow.nodes.find((node) => node.id === 'account:checking')

    expect(checking?.position).toEqual({ x: 320, y: 0 })
  })

  it('marks over-allocated Income nodes and leaves funded ones clear', () => {
    const snapshot = populatedSnapshot()
    snapshot.transfers.push({
      id: 'salary-to-retirement',
      source: { kind: 'income', id: 'salary' },
      destination: { kind: 'account', id: 'retirement' },
      monthlyAmount: 4200,
    })

    const flow = toReactFlowElements(buildAccountMap(snapshot))
    const salary = flow.nodes.find((node) => node.id === 'income:salary')

    expect(salary?.data).toMatchObject({ overage: 700 })
  })

  it('exposes the Transfer id on editable edges for form lookup', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()))
    const editable = flow.edges.find(
      (edge) => edge.id === 'transfer:salary-to-checking',
    )
    const derived = flow.edges.find((edge) => edge.id === 'costs-edge')

    expect(editable?.data).toMatchObject({ transferId: 'salary-to-checking' })
    expect(derived?.data).toMatchObject({ transferId: null })
  })
})

describe('toReactFlowElements projection overlay', () => {
  it('leaves Account nodes on current balances without a projection', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()))
    const checking = flow.nodes.find((node) => node.id === 'account:checking')

    expect(checking?.data).toMatchObject({
      balance: 2500,
      projectedBalance: null,
      projectionLabel: null,
      isProjectedNegative: false,
    })
  })

  it('overlays end-of-horizon balances and labels on Account nodes', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()), {
      horizonYears: 10,
      endBalances: { checking: 12500, retirement: 80000 },
    })
    const checking = flow.nodes.find((node) => node.id === 'account:checking')
    const retirement = flow.nodes.find(
      (node) => node.id === 'account:retirement',
    )

    expect(checking?.data).toMatchObject({
      balance: 2500,
      projectedBalance: 12500,
      projectionLabel: 'Projected value in 10 years',
      isProjectedNegative: false,
    })
    expect(retirement?.data).toMatchObject({ projectedBalance: 80000 })
  })

  it('flags negative projected balances and uses a singular year label', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()), {
      horizonYears: 1,
      endBalances: { checking: -500, retirement: 0 },
    })
    const checking = flow.nodes.find((node) => node.id === 'account:checking')
    const retirement = flow.nodes.find(
      (node) => node.id === 'account:retirement',
    )

    expect(checking?.data).toMatchObject({
      projectedBalance: -500,
      projectionLabel: 'Projected value in 1 year',
      isProjectedNegative: true,
    })
    expect(retirement?.data).toMatchObject({ isProjectedNegative: false })
  })

  it('labels Accounts missing from a held projection as not in the projection', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()), {
      horizonYears: 10,
      endBalances: { retirement: 80000 },
    })
    const checking = flow.nodes.find((node) => node.id === 'account:checking')

    expect(checking?.data).toMatchObject({
      balance: 2500,
      projectedBalance: null,
      projectionLabel: 'Not in projection',
      isProjectedNegative: false,
      baselineProjectedBalance: null,
      projectedDelta: null,
    })
  })

  it('includes baseline projected balances and signed deltas in What-If Mode', () => {
    const flow = toReactFlowElements(buildAccountMap(populatedSnapshot()), {
      horizonYears: 10,
      endBalances: { checking: 15000, retirement: 75000 },
      baselineEndBalances: { checking: 12500, retirement: 80000 },
    })
    const checking = flow.nodes.find((node) => node.id === 'account:checking')
    const retirement = flow.nodes.find(
      (node) => node.id === 'account:retirement',
    )

    expect(checking?.data).toMatchObject({
      projectedBalance: 15000,
      baselineProjectedBalance: 12500,
      projectedDelta: 2500,
    })
    expect(retirement?.data).toMatchObject({
      projectedBalance: 75000,
      baselineProjectedBalance: 80000,
      projectedDelta: -5000,
    })
  })
})
