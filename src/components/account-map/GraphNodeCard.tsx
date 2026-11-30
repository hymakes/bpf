import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function GraphNodeCard({
  title,
  badge,
  children,
}: {
  title: string
  badge: ReactNode
  children: ReactNode
}) {
  return (
    <Card className="w-56 border-2 py-3 shadow-shadow">
      <CardHeader className="gap-1 px-3">
        <CardTitle className="truncate text-base">{title}</CardTitle>
        {badge}
      </CardHeader>
      <CardContent className="px-3 text-sm">{children}</CardContent>
    </Card>
  )
}
