import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function PlaceholderPanel({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <CardTitle>
          <h2 className="text-xl">{title}</h2>
        </CardTitle>
        <Badge>Placeholder</Badge>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}
