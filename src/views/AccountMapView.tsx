import { useCallback, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { toReactFlowElements } from '@/adapters/reactflow/accountMapAdapter'
import { useSnapshot } from '@/app/SnapshotContext'
import {
  AccountMapSheet,
  type MapSelection,
  type MapTab,
} from '@/components/account-map/AccountMapSheet'
import { CostsWarnings } from '@/components/account-map/CostsWarnings'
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
  const [panelOpen, setPanelOpen] = useState(true)
  const [tab, setTab] = useState<MapTab>('accounts')
  const [selection, setSelection] = useState<MapSelection>(null)

  const flow = useMemo(
    () => toReactFlowElements(buildAccountMap(snapshot)),
    [snapshot],
  )

  const isEmpty = !flow.nodes.some(
    (node) => node.type === 'account' || node.type === 'income',
  )
  const layoutKey = flow.nodes.map((node) => node.id).join('|')

  const openPanel = useCallback((nextTab: MapTab, nextSelection: MapSelection) => {
    setPanelOpen(true)
    setTab(nextTab)
    setSelection(nextSelection)
  }, [])

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, clicked: Node) => {
      const data = clicked.data as Record<string, unknown>

      if (clicked.type === 'costs') {
        openPanel('costs', null)
        return
      }
      if (clicked.type === 'income' && typeof data.incomeId === 'string') {
        openPanel('income', { kind: 'income', id: data.incomeId })
        return
      }
      if (clicked.type === 'account' && typeof data.accountId === 'string') {
        openPanel('accounts', { kind: 'account', id: data.accountId })
      }
    },
    [openPanel],
  )

  const handleEdgeClick = useCallback(
    (
      _event: React.MouseEvent,
      edge: { id?: string; data?: Record<string, unknown> },
    ) => {
      const transferId = edge.data?.transferId
      if (typeof transferId === 'string') {
        openPanel('transfers', { kind: 'transfer', id: transferId })
        return
      }
      if (edge.id === 'costs-edge') {
        openPanel('costs', null)
      }
    },
    [openPanel],
  )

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
        <div className="flex gap-2">
          <Button onClick={() => openPanel('transfers', null)}>
            New transfer
          </Button>
          <Button onClick={() => openPanel('accounts', null)}>Add account</Button>
        </div>
      </div>

      <CostsWarnings
        onChooseFundingAccount={() => openPanel('costs', null)}
      />

      {isEmpty ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No accounts yet</EmptyTitle>
            <EmptyDescription>
              Add your first Account to see the graph. Income and Transfers are
              edited in the side panel.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => openPanel('accounts', null)}>
              Add first account
            </Button>
          </EmptyContent>
        </Empty>
      ) : null}

      <div className="relative h-[560px] w-full border-2 border-border bg-secondary-background">
        <ReactFlow
          key={layoutKey}
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={accountMapNodeTypes}
          onNodeClick={handleNodeClick}
          onEdgeClick={handleEdgeClick}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      <AccountMapSheet
        open={panelOpen}
        onOpenChange={setPanelOpen}
        tab={tab}
        onTabChange={setTab}
        selection={selection}
        onSelectionChange={setSelection}
      />
    </div>
  )
}
