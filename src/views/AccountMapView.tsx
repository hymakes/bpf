import { useMemo, useState } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { toReactFlowElements } from '@/adapters/reactflow/accountMapAdapter'
import { useSnapshot } from '@/app/SnapshotContext'
import { AddAccountSheet } from '@/components/account-map/AddAccountSheet'
import { accountMapNodeTypes } from '@/components/account-map/nodeTypes'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import { buildAccountMap } from '@/domain/accountMap'

export function AccountMapView() {
  const { snapshot } = useSnapshot()
  const [sheetOpen, setSheetOpen] = useState(false)

  const flow = useMemo(
    () => toReactFlowElements(buildAccountMap(snapshot)),
    [snapshot],
  )

  const isEmpty = flow.nodes.length === 0
  const layoutKey = flow.nodes.map((node) => node.id).join('|')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Account map</h1>
          <p className="mt-2 max-w-2xl">
            Income and Accounts feed Transfers. Costs is the monthly sink. Node
            positions are laid out automatically and are never saved.
          </p>
        </div>
        <Button onClick={() => setSheetOpen(true)}>Add account</Button>
      </div>

      <div className="relative h-[560px] w-full border-2 border-border bg-secondary-background">
        <ReactFlow
          key={layoutKey}
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={accountMapNodeTypes}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>

        {isEmpty ? (
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="w-full max-w-lg">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>No accounts yet</EmptyTitle>
                  <EmptyDescription>
                    Add your first Account to see the graph. Income and Transfer
                    editing arrives in the account-map slice.
                  </EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <Button onClick={() => setSheetOpen(true)}>
                    Add first account
                  </Button>
                </EmptyContent>
              </Empty>
            </div>
          </div>
        ) : null}
      </div>

      <AddAccountSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  )
}
