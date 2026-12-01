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
        className={data.funded ? undefined : 'border-dashed'}
        badge={
          <Badge variant={data.funded ? 'neutral' : 'destructive'}>
            {data.funded ? 'Costs' : 'Unfunded'}
          </Badge>
        }
      >
        <p className="font-heading">{formatMonthly(data.monthlyCosts)}</p>
        <p className="mt-1">
          {data.funded && data.fundingAccountName !== null
            ? `Paid from ${data.fundingAccountName}`
            : 'No funding Account chosen.'}
        </p>
      </GraphNodeCard>
    </div>
  )
}
