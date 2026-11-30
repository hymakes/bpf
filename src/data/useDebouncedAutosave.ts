import { useEffect, useRef } from 'react'
import type { Snapshot } from '@/domain/types'
import { saveSnapshot } from './storage'

export interface DebouncedAutosaveOptions {
  delayMs?: number
  storage?: Storage
}

export function useDebouncedAutosave(
  snapshot: Snapshot | null,
  {
    delayMs = 500,
    storage = window.localStorage,
  }: DebouncedAutosaveOptions = {},
): void {
  const lastSnapshot = useRef<Snapshot | null>(snapshot)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (snapshot === null || snapshot === lastSnapshot.current) {
      return
    }
    lastSnapshot.current = snapshot

    if (timer.current !== null) {
      clearTimeout(timer.current)
    }

    timer.current = setTimeout(() => {
      saveSnapshot(snapshot, storage)
      timer.current = null
    }, delayMs)

    return () => {
      if (timer.current !== null) {
        clearTimeout(timer.current)
        timer.current = null
      }
    }
  }, [snapshot, delayMs, storage])
}
