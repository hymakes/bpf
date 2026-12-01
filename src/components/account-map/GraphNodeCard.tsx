import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export function GraphNodeCard({
  title,
  badge,
  className,
  children,
}: {
  title: string
  badge: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <Card className={cn('w-56 border-2 py-3 shadow-shadow', className)}>
      <CardHeader className="gap-1 px-3">
        <CardTitle className="truncate text-base">{title}</CardTitle>
        {badge}
      </CardHeader>
      <CardContent className="px-3 text-sm">{children}</CardContent>
    </Card>
  )
}
