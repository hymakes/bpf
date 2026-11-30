import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { PlaceholderPanel } from '@/components/dashboard/PlaceholderPanel'

export function DashboardView() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl">Dashboard</h1>
        <p className="mt-2">
          The shell is live. Every panel below is a labelled placeholder until
          its feature slice lands.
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
          here.
        </PlaceholderPanel>
        <PlaceholderPanel title="Long-term rating">
          Retirement Readiness and the long-term rating will appear here.
        </PlaceholderPanel>
        <PlaceholderPanel title="Tasks">
          Derived tasks from the current snapshot will appear here.
        </PlaceholderPanel>
        <PlaceholderPanel title="Budget donut">
          The budget breakdown chart will appear here.
        </PlaceholderPanel>
        <PlaceholderPanel title="Cash reserve">
          Total cash, emergency-fund coverage, and goal funding will appear
          here.
        </PlaceholderPanel>
      </div>
    </div>
  )
}
