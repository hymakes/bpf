import { Handle, Position, type NodeProps } from '@xyflow/react'
import { Badge } from '@/components/ui/badge'
import type { IncomeFlowNode } from '@/adapters/reactflow/accountMapAdapter'
import { formatMonthly } from '@/lib/format'
import { GraphNodeCard } from './GraphNodeCard'

export function IncomeNode({ data }: NodeProps<IncomeFlowNode>) {
  return (
    <div className="relative">
      <GraphNodeCard title={data.name} badge={<Badge>Income</Badge>}>
        <p className="font-heading">{formatMonthly(data.monthlyAmount)}</p>
      </GraphNodeCard>
      <Handle type="source" position={Position.Right} />
    </div>
  )
}
