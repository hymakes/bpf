import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedAutosave } from '@/data/useDebouncedAutosave'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function createStorage() {
  const writes: string[] = []
  const storage = {
    getItem: () => null,
    setItem: (_key: string, value: string) => {
      writes.push(value)
    },
    removeItem: () => {},
    clear: () => {},
    key: () => null,
    length: 0,
  } as unknown as Storage
  return { storage, writes }
}

function withAge(snapshot: Snapshot, currentAge: number): Snapshot {
  return {
    ...snapshot,
    profile: { ...snapshot.profile, currentAge },
  }
}

describe('useDebouncedAutosave', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('does not save on the initial render', () => {
    vi.useFakeTimers()
    const { storage, writes } = createStorage()

    renderHook(() =>
      useDebouncedAutosave(createEmptySnapshot(), {
        delayMs: 100,
        storage,
      }),
    )

    act(() => {
      vi.advanceTimersByTime(100)
    })

    expect(writes).toEqual([])
  })

  it('saves the latest snapshot once after a burst of changes', () => {
    vi.useFakeTimers()
    const { storage, writes } = createStorage()
    const first = createEmptySnapshot()
    const second = withAge(first, 26)
    const third = withAge(first, 27)

    const { rerender } = renderHook(
      ({ snapshot }: { snapshot: Snapshot }) =>
        useDebouncedAutosave(snapshot, { delayMs: 300, storage }),
      { initialProps: { snapshot: first } },
    )

    rerender({ snapshot: second })
    act(() => {
      vi.advanceTimersByTime(100)
    })
    rerender({ snapshot: third })
    act(() => {
      vi.advanceTimersByTime(299)
    })

    expect(writes).toEqual([])

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(writes).toHaveLength(1)
    expect(JSON.parse(writes[0]).profile.currentAge).toBe(27)
  })
})
