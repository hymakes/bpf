import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import type { IncomeFlowNode } from '@/adapters/reactflow/accountMapAdapter'
import { formatMonthly } from '@/lib/format'
import { GraphNodeCard } from './GraphNodeCard'

export function IncomeNode({ data }: NodeProps<IncomeFlowNode>) {
  return (
    <div className="relative">
      <GraphNodeCard
        title={data.name}
        badge={
          data.overage !== null ? (
            <Badge variant="destructive">Over-allocated</Badge>
          ) : (
            <Badge>Income</Badge>
          )
        }
      >
        <p className="font-heading">{formatMonthly(data.monthlyAmount)}</p>
        {data.overage !== null ? (
          <p
            role="status"
            className="mt-1 text-xs font-heading text-chart-2"
          >
            Over by {formatMonthly(data.overage)}
          </p>
        ) : null}
      </GraphNodeCard>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
