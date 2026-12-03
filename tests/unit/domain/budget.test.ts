import { describe, expect, it } from 'vitest'
import { getBudgetSlices, getMonthlyCosts, updateBudget } from '@/domain/budget'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Budget } from '@/domain/types'

const budget: Budget = {
  housing: 1200,
  food: 400,
  transportation: 150,
  utilities: 200,
  insurance: 100,
  subscriptions: 50,
}

describe('getBudgetSlices', () => {
  it('returns every category with its total and share', () => {
    const slices = getBudgetSlices(budget)

    expect(slices.map((slice) => slice.key)).toEqual([
      'housing',
      'food',
      'transportation',
      'utilities',
      'insurance',
      'subscriptions',
    ])
    expect(slices.map((slice) => slice.label)).toEqual([
      'Housing',
      'Food',
      'Transportation',
      'Utilities',
      'Insurance',
      'Subscriptions',
    ])
    expect(slices.find((slice) => slice.key === 'housing')).toMatchObject({
      value: 1200,
      share: 1200 / 2100,
      percent: (1200 / 2100) * 100,
    })
  })

  it('returns zero shares for a zero budget', () => {
    const slices = getBudgetSlices({
      housing: 0,
      food: 0,
      transportation: 0,
      utilities: 0,
      insurance: 0,
      subscriptions: 0,
    })

    expect(
      slices.every(
        (slice) => slice.value === 0 && slice.share === 0 && slice.percent === 0,
      ),
    ).toBe(true)
    expect(getMonthlyCosts(budget)).toBe(2100)
  })
})

describe('updateBudget', () => {
  it('replaces the given categories and keeps the rest', () => {
    const snapshot = { ...createEmptySnapshot(), budget: { ...budget } }

    const next = updateBudget(snapshot, { housing: 1500, food: 450 })

    expect(next.budget).toEqual({ ...budget, housing: 1500, food: 450 })
    expect(next.budget).not.toBe(snapshot.budget)
  })

  it('does not mutate the original snapshot', () => {
    const snapshot = { ...createEmptySnapshot(), budget: { ...budget } }

    updateBudget(snapshot, { housing: 1500 })

    expect(snapshot.budget.housing).toBe(1200)
  })

  it('rejects negative and non-finite amounts', () => {
    const snapshot = { ...createEmptySnapshot(), budget: { ...budget } }

    expect(() => updateBudget(snapshot, { housing: -1 })).toThrow(
      'Housing must be zero or more',
    )
    expect(() =>
      updateBudget(snapshot, { food: Number.POSITIVE_INFINITY }),
    ).toThrow('Food must be zero or more')
  })
})
