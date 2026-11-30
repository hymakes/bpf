import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'

export function RetirementPlannerView() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Retirement planner</h1>

      <Empty>
        <EmptyHeader>
          <EmptyTitle>No retirement projection yet</EmptyTitle>
          <EmptyDescription>
            Add an investment account in the account map. The planner will use
            those balances as the Starting Portfolio.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link className={buttonVariants()} to="/map">
            Back to account map
          </Link>
        </EmptyContent>
      </Empty>
    </div>
  )
}
