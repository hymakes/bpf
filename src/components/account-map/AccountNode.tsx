import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import type { AccountFlowNode } from '@/adapters/reactflow/accountMapAdapter'
import { formatCurrency } from '@/lib/format'
import { GraphNodeCard } from './GraphNodeCard'

export function AccountNode({ data }: NodeProps<AccountFlowNode>) {
  return (
    <div className="relative">
      <Handle type="target" position={Position.Left} />
      <GraphNodeCard
        title={data.name}
        badge={<Badge variant="neutral">{data.accountTypeLabel}</Badge>}
      >
        <p className="font-heading">{formatCurrency(data.balance)}</p>
        <p className="text-xs capitalize">{data.category}</p>
      </GraphNodeCard>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
