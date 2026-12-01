import { describe, expect, it } from 'vitest'
import { getBudgetSlices, getMonthlyCosts } from '@/domain/budget'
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
