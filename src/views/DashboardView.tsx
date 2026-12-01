import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSnapshot } from '@/app/SnapshotContext'
import { BudgetDonut } from '@/components/dashboard/BudgetDonut'
import { PlaceholderPanel } from '@/components/dashboard/PlaceholderPanel'
import { TasksPanel } from '@/components/dashboard/TasksPanel'
import { buttonVariants } from '@/components/ui/button'
import { deriveTasks } from '@/domain/tasks'

export function DashboardView() {
  const { snapshot } = useSnapshot()
  const tasks = useMemo(
    () => deriveTasks(snapshot, new Date()),
    [snapshot],
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Dashboard</h1>
        <p className="mt-2 max-w-2xl">
          Your budget, open tasks, and planning placeholders. Ratings and Cash
          Reserve Allocation remain labelled placeholders until their slices
          land.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link className={buttonVariants()} to="/map">
            Open account map
          </Link>
          <Link className={buttonVariants({ variant: 'neutral' })} to="/setup">
            Review setup
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <PlaceholderPanel title="Short-term rating">
          Cash Reserve Allocation and the emergency-fund percentage will appear
          here. No allocation math runs yet.
        </PlaceholderPanel>
        <PlaceholderPanel title="Long-term rating">
          Retirement readiness is not calculated yet. This placeholder will not
          imply readiness before the retirement planner slice.
        </PlaceholderPanel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <BudgetDonut budget={snapshot.budget} />
        <TasksPanel tasks={tasks} />
      </div>

      <PlaceholderPanel title="Cash reserve">
        The Cash Reserve total, funded Savings Goals, and Total Coverage will
        appear here once Cash Reserve Allocation lands.
      </PlaceholderPanel>
    </div>
  )
}
