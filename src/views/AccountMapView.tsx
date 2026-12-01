import { useCallback, useMemo, useState } from 'react'
import {
  Background,
  Controls,
  ReactFlow,
  type Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import {
  toReactFlowElements,
  type ProjectionOverlay,
} from '@/adapters/reactflow/accountMapAdapter'
import { useSnapshot } from '@/app/SnapshotContext'
import {
  AccountMapSheet,
  type MapSelection,
  type MapTab,
} from '@/components/account-map/AccountMapSheet'
import { CostsWarnings } from '@/components/account-map/CostsWarnings'
import { ProjectionBreakdownTable } from '@/components/account-map/ProjectionBreakdownTable'
import { ProjectionControls } from '@/components/account-map/ProjectionControls'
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
import {
  DEFAULT_PROJECTION_HORIZON_YEARS,
  MAX_PROJECTION_HORIZON_YEARS,
  MIN_PROJECTION_HORIZON_YEARS,
  parseProjectionHorizonYears,
  runProjection,
  type ProjectionResult,
} from '@/domain/projection'
import { buildProjectionInput } from '@/domain/projectionInput'

export function AccountMapView() {
  const { snapshot } = useSnapshot()
  const [panelOpen, setPanelOpen] = useState(true)
  const [tab, setTab] = useState<MapTab>('accounts')
  const [selection, setSelection] = useState<MapSelection>(null)
  const [horizon, setHorizon] = useState(String(DEFAULT_PROJECTION_HORIZON_YEARS))
  const [horizonError, setHorizonError] = useState<string | null>(null)
  const [projectionError, setProjectionError] = useState<string | null>(null)
  const [projection, setProjection] = useState<ProjectionResult | null>(null)
  const [showProjected, setShowProjected] = useState(true)

  const projectionOverlay = useMemo((): ProjectionOverlay | null => {
    return projection && showProjected
      ? {
          horizonYears: projection.horizonYears,
          endBalances: projection.endBalances,
        }
      : null
  }, [projection, showProjected])

  const flow = useMemo(
    () => toReactFlowElements(buildAccountMap(snapshot), projectionOverlay),
    [snapshot, projectionOverlay],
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

  const handleHorizonChange = useCallback((value: string) => {
    setHorizon(value)
    setHorizonError(null)
    setProjectionError(null)
  }, [])

  const handleRunProjection = useCallback(() => {
    const horizonYears = parseProjectionHorizonYears(horizon)
    if (horizonYears === null) {
      setHorizonError(
        `Enter a whole number of years from ${MIN_PROJECTION_HORIZON_YEARS} to ${MAX_PROJECTION_HORIZON_YEARS}.`,
      )
      return
    }

    setHorizonError(null)
    setProjectionError(null)
    try {
      setProjection(runProjection(buildProjectionInput(snapshot, horizonYears)))
      setShowProjected(true)
    } catch (error) {
      setProjectionError(
        error instanceof Error
          ? error.message
          : 'Could not run the projection.',
      )
    }
  }, [horizon, snapshot])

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

      <ProjectionControls
        horizon={horizon}
        onHorizonChange={handleHorizonChange}
        error={horizonError}
        projectionError={projectionError}
        hasProjection={projection !== null}
        showProjected={showProjected}
        onShowProjectedChange={setShowProjected}
        onRun={handleRunProjection}
      />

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

      {projection !== null ? (
        <ProjectionBreakdownTable result={projection} />
      ) : null}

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
