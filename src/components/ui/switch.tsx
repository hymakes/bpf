"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import * as React from "react"

import { cn } from "@/lib/utils"

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-6 w-11 shrink-0 items-center rounded-base border-2 border-border bg-secondary-background shadow-shadow transition-colors data-checked:bg-ring data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-5 translate-x-0.5 rounded-base border-2 border-border bg-background shadow-shadow transition-transform data-checked:translate-x-[calc(100%-0.25rem)]"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
