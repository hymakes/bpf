import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import type { CostsFlowNode } from '@/adapters/reactflow/accountMapAdapter'
import { formatMonthly } from '@/lib/format'
import { GraphNodeCard } from './GraphNodeCard'

export function CostsNode({ data }: NodeProps<CostsFlowNode>) {
  return (
    <div className="relative">
      <Handle type="target" position={Position.Left} />
      <GraphNodeCard
        title="Monthly Costs"
        badge={<Badge variant="neutral">Costs</Badge>}
      >
        <p className="font-heading">{formatMonthly(data.monthlyCosts)}</p>
      </GraphNodeCard>
    </div>
  )
}
