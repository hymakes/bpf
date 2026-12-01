import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty'
import type { DerivedTask } from '@/domain/tasks'

export function TasksPanel({ tasks }: { tasks: DerivedTask[] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <CardTitle>
          <h2 className="text-xl">Tasks</h2>
        </CardTitle>
        <Badge variant={tasks.length > 0 ? 'default' : 'neutral'}>
          {tasks.length > 0 ? `${tasks.length} open` : 'All clear'}
        </Badge>
      </CardHeader>
      <CardContent>
        {tasks.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No open tasks</EmptyTitle>
              <EmptyDescription>
                Your plan has the inputs these checks need. Keep it current with
                Review setup whenever life changes.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="space-y-3">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link
                  className="flex items-center justify-between gap-3 border-2 border-border bg-secondary-background p-3 font-base shadow-shadow transition-transform hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:outline-hidden"
                  to={task.href}
                >
                  <span>{task.label}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
