import {
  MarkerType,
  type Edge,
  type Node,
} from '@xyflow/react'
import type {
  AccountMapEdge,
  AccountMapModel,
  AccountMapNode,
} from '@/domain/accountMap'
import type { AccountTypeCategory } from '@/domain/types'
import { formatMonthly } from '@/lib/format'

export interface IncomeNodeData extends Record<string, unknown> {
  incomeId: string
  name: string
  monthlyAmount: number
  overage: number | null
}

export interface AccountNodeData extends Record<string, unknown> {
  accountId: string
  name: string
  accountTypeId: string
  accountTypeLabel: string
  category: AccountTypeCategory
  balance: number
  projectedBalance: number | null
  projectionLabel: string | null
  isProjectedNegative: boolean
  baselineProjectedBalance: number | null
  projectedDelta: number | null
}

export interface CostsNodeData extends Record<string, unknown> {
  monthlyCosts: number
  funded: boolean
  fundingAccountName: string | null
}

export type IncomeFlowNode = Node<IncomeNodeData, 'income'>
export type AccountFlowNode = Node<AccountNodeData, 'account'>
export type CostsFlowNode = Node<CostsNodeData, 'costs'>
export type AccountMapFlowNode =
  | IncomeFlowNode
  | AccountFlowNode
  | CostsFlowNode

export interface AccountMapFlow {
  nodes: AccountMapFlowNode[]
  edges: Edge[]
}

export interface ProjectionOverlay {
  horizonYears: number
  endBalances: Record<string, number>
  baselineEndBalances?: Record<string, number> | null
}

export function projectionLabel(horizonYears: number): string {
  return `Projected value in ${horizonYears} year${horizonYears === 1 ? '' : 's'}`
}

const COLUMN_X = {
  income: 0,
  account: 320,
  costs: 640,
} as const

const ROW_GAP = 160

function flowNode(
  node: AccountMapNode,
  position: { x: number; y: number },
  projection: ProjectionOverlay | null,
) {
  if (node.kind === 'income') {
    return {
      id: node.id,
      type: 'income',
      position,
      data: {
        incomeId: node.incomeId,
        name: node.name,
        monthlyAmount: node.monthlyAmount,
        overage: node.overage,
      },
    } satisfies IncomeFlowNode
  }

  if (node.kind === 'account') {
    const projectedBalance = projection?.endBalances[node.accountId] ?? null
    const baselineProjectedBalance =
      projection?.baselineEndBalances?.[node.accountId] ?? null
    const projectedDelta =
      projectedBalance !== null && baselineProjectedBalance !== null
        ? projectedBalance - baselineProjectedBalance
        : null

    return {
      id: node.id,
      type: 'account',
      position,
      data: {
        accountId: node.accountId,
        name: node.name,
        accountTypeId: node.accountTypeId,
        accountTypeLabel: node.accountTypeLabel,
        category: node.category,
        balance: node.balance,
        projectedBalance,
        projectionLabel:
          projection !== null
            ? projectedBalance !== null
              ? projectionLabel(projection.horizonYears)
              : 'Not in projection'
            : null,
        isProjectedNegative: projectedBalance !== null && projectedBalance < 0,
        baselineProjectedBalance,
        projectedDelta,
      },
    } satisfies AccountFlowNode
  }

  return {
    id: node.id,
    type: 'costs',
    position,
    data: {
      monthlyCosts: node.monthlyCosts,
      funded: node.funded,
      fundingAccountName: node.fundingAccountName,
    },
  } satisfies CostsFlowNode
}

export interface EdgeData extends Record<string, unknown> {
  monthlyAmount: number
  derived: boolean
  transferId: string | null
}

function flowEdge(edge: AccountMapEdge): Edge {
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: 'smoothstep',
    label: formatMonthly(edge.monthlyAmount),
    markerEnd: { type: MarkerType.ArrowClosed },
    data: {
      monthlyAmount: edge.monthlyAmount,
      derived: edge.derived,
      transferId: edge.transferId,
    } satisfies EdgeData,
  }
}

export function toReactFlowElements(
  model: AccountMapModel,
  projection: ProjectionOverlay | null = null,
): AccountMapFlow {
  const nextRow = { income: 0, account: 0, costs: 0 }

  const nodes = model.nodes.map((node) => {
    const row = nextRow[node.kind]
    nextRow[node.kind] += 1
    return flowNode(node, { x: COLUMN_X[node.kind], y: row * ROW_GAP }, projection)
  })

  return {
    nodes,
    edges: model.edges.map(flowEdge),
  }
}
