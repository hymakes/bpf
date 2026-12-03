import { describe, expect, it } from 'vitest'
import { EMERGENCY_FUND_ID } from '@/domain/constants'
import {
  addSavingsGoal,
  savingsGoalFieldErrors,
} from '@/domain/savingsGoals'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { SavingsGoal, Snapshot } from '@/domain/types'

const bike: SavingsGoal = {
  id: 'bike',
  name: 'Bike',
  targetAmount: 1000,
  currentSaved: 0,
  targetDate: null,
}

function baseSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.savingsGoals = [{ ...bike, id: 'existing' }]
  snapshot.priorityOrder = [EMERGENCY_FUND_ID, 'existing']
  return snapshot
}

describe('addSavingsGoal', () => {
  it('appends the goal and its id to the bottom of the Priority Order', () => {
    const next = addSavingsGoal(baseSnapshot(), bike)

    expect(next.savingsGoals.map((goal) => goal.id)).toEqual([
      'existing',
      'bike',
    ])
    expect(next.priorityOrder).toEqual([EMERGENCY_FUND_ID, 'existing', 'bike'])
  })

  it('keeps the Emergency Fund in the Priority Order', () => {
    const snapshot = baseSnapshot()
    snapshot.priorityOrder = []

    const next = addSavingsGoal(snapshot, bike)

    expect(next.priorityOrder).toEqual([EMERGENCY_FUND_ID, 'existing', 'bike'])
  })

  it('does not mutate the original snapshot', () => {
    const snapshot = baseSnapshot()

    addSavingsGoal(snapshot, bike)

    expect(snapshot.savingsGoals.map((goal) => goal.id)).toEqual(['existing'])
    expect(snapshot.priorityOrder).toEqual([EMERGENCY_FUND_ID, 'existing'])
  })

  it('allows a goal without a target amount', () => {
    const next = addSavingsGoal(baseSnapshot(), { ...bike, targetAmount: null })

    expect(next.savingsGoals[1].targetAmount).toBeNull()
  })

  it('rejects a duplicate id', () => {
    expect(() =>
      addSavingsGoal(baseSnapshot(), { ...bike, id: 'existing' }),
    ).toThrow('Duplicate Savings Goal id')
  })

  it('rejects an empty name', () => {
    expect(() =>
      addSavingsGoal(baseSnapshot(), { ...bike, name: '  ' }),
    ).toThrow('Goal name must not be empty')
  })

  it('rejects negative amounts', () => {
    expect(() =>
      addSavingsGoal(baseSnapshot(), { ...bike, targetAmount: -1 }),
    ).toThrow('Target amount must be zero or more')
    expect(() =>
      addSavingsGoal(baseSnapshot(), { ...bike, currentSaved: -1 }),
    ).toThrow('Saved so far must be zero or more')
  })
})

describe('savingsGoalFieldErrors', () => {
  it('reports each invalid field', () => {
    const issues = savingsGoalFieldErrors({
      ...bike,
      name: '',
      targetAmount: -1,
      currentSaved: -1,
      targetDate: 'not-a-date',
    })

    expect(issues.map((issue) => issue.field)).toEqual([
      'name',
      'targetAmount',
      'currentSaved',
      'targetDate',
    ])
  })
})
