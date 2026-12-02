import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import type { AccountFlowNode } from '@/adapters/reactflow/accountMapAdapter'
import { formatCurrency, formatSignedCurrencyDelta } from '@/lib/format'
import { GraphNodeCard } from './GraphNodeCard'

export function AccountNode({ data }: NodeProps<AccountFlowNode>) {
  const balance = data.projectedBalance ?? data.balance

  return (
    <div className="relative">
      <Handle type="target" position={Position.Left} />
      <GraphNodeCard
        title={data.name}
        badge={
          <div className="flex flex-wrap gap-1">
            <Badge variant="neutral">{data.accountTypeLabel}</Badge>
            {data.isProjectedNegative ? (
              <Badge variant="destructive">Negative</Badge>
            ) : null}
          </div>
        }
      >
        <p className="font-heading">{formatCurrency(balance)}</p>
        {data.projectionLabel !== null ? (
          <p className="text-xs">{data.projectionLabel}</p>
        ) : null}
        {data.baselineProjectedBalance !== null &&
        data.projectedDelta !== null ? (
          <p className="text-xs">
            Saved: {formatCurrency(data.baselineProjectedBalance)} (
            {formatSignedCurrencyDelta(data.projectedDelta)})
          </p>
        ) : null}
        <p className="text-xs capitalize">{data.category}</p>
      </GraphNodeCard>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
