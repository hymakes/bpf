import { describe, expect, it } from 'vitest'
import { monthlyCosts } from '@/domain/costs'
import { runProjection } from '@/domain/projection'
import {
  buildAccountMapFromScenario,
  buildProjectionInputFromScenario,
  createProjectionScenario,
  resetProjectionScenario,
  scenarioDiffersFromSnapshot,
  setScenarioAccountOverride,
  setScenarioHorizon,
  setScenarioIncomeOverride,
  setScenarioMonthlyCostsOverride,
  setScenarioTransferOverride,
} from '@/domain/projectionScenario'
import { createEmptySnapshot } from '@/domain/snapshot'
import type { Snapshot } from '@/domain/types'

function sampleSnapshot(): Snapshot {
  const snapshot = createEmptySnapshot()
  snapshot.accounts = [
    {
      id: 'checking',
      name: 'Checking',
      accountTypeId: 'cash',
      balance: 2500,
      annualRate: 0.01,
      taxOnWithdrawal: false,
    },
    {
      id: 'retirement',
      name: 'Retirement',
      accountTypeId: '401k',
      balance: 40000,
      annualRate: 0.07,
      taxOnWithdrawal: true,
    },
  ]
  snapshot.incomes = [
    { id: 'paycheck', name: 'Paycheck', monthlyAmount: 5000 },
  ]
  snapshot.transfers = [
    {
      id: 'paycheck-to-checking',
      source: { kind: 'income', id: 'paycheck' },
      destination: { kind: 'account', id: 'checking' },
      monthlyAmount: 2000,
    },
    {
      id: 'checking-to-retirement',
      source: { kind: 'account', id: 'checking' },
      destination: { kind: 'account', id: 'retirement' },
      monthlyAmount: 500,
    },
  ]
  snapshot.budget.housing = 1200
  snapshot.budget.food = 300
  snapshot.costs = {
    included: true,
    fundingAccountId: 'checking',
    previousFundingAccountId: null,
  }
  return snapshot
}

describe('ProjectionScenario', () => {
  it('starts identical to the saved snapshot and reports no differences', () => {
    const snapshot = sampleSnapshot()
    const scenario = createProjectionScenario(10)

    expect(scenarioDiffersFromSnapshot(scenario, snapshot)).toBe(false)
  })

  it('overrides Account balance, annual rate, Income amount, Transfer amount, Monthly Costs, and horizon without mutating the snapshot', () => {
    const snapshot = sampleSnapshot()
    const before = structuredClone(snapshot)

    let scenario = createProjectionScenario(10)
    scenario = setScenarioAccountOverride(scenario, snapshot, 'checking', {
      balance: 6000,
      annualRate: 0.03,
    })
    scenario = setScenarioIncomeOverride(scenario, snapshot, 'paycheck', 6500)
    scenario = setScenarioTransferOverride(
      scenario,
      snapshot,
      'paycheck-to-checking',
      2600,
    )
    scenario = setScenarioMonthlyCostsOverride(scenario, snapshot, 1900)
    scenario = setScenarioHorizon(scenario, 15)

    expect(scenarioDiffersFromSnapshot(scenario, snapshot)).toBe(true)
    expect(snapshot).toEqual(before)
    expect(monthlyCosts(snapshot.budget)).toBe(1500)

    const input = buildProjectionInputFromScenario(
      snapshot,
      scenario,
      new Date(2026, 0, 10),
    )

    expect(input).toEqual({
      accounts: [
        {
          id: 'checking',
          name: 'Checking',
          startingBalance: 6000,
          annualRate: 0.03,
        },
        {
          id: 'retirement',
          name: 'Retirement',
          startingBalance: 40000,
          annualRate: 0.07,
        },
      ],
      incomes: [{ id: 'paycheck', name: 'Paycheck', monthlyAmount: 6500 }],
      transfers: [
        {
          id: 'paycheck-to-checking',
          source: { kind: 'income', id: 'paycheck' },
          destination: { kind: 'account', id: 'checking' },
          monthlyAmount: 2600,
        },
        {
          id: 'checking-to-retirement',
          source: { kind: 'account', id: 'checking' },
          destination: { kind: 'account', id: 'retirement' },
          monthlyAmount: 500,
        },
      ],
      costs: {
        funderAccountId: 'checking',
        monthlyAmount: 1900,
      },
      horizonYears: 15,
      startMonth: { year: 2026, month: 2 },
    })

    const map = buildAccountMapFromScenario(snapshot, scenario)
    const checkingNode = map.nodes.find((node) => node.id === 'account:checking')
    const incomeNode = map.nodes.find((node) => node.id === 'income:paycheck')
    const costsNode = map.nodes.find((node) => node.id === 'costs')
    const transferEdge = map.edges.find(
      (edge) => edge.id === 'transfer:paycheck-to-checking',
    )
    const costsEdge = map.edges.find((edge) => edge.id === 'costs-edge')

    expect(checkingNode).toMatchObject({ balance: 6000 })
    expect(incomeNode).toMatchObject({ monthlyAmount: 6500 })
    expect(costsNode).toMatchObject({ monthlyCosts: 1900 })
    expect(transferEdge).toMatchObject({ monthlyAmount: 2600 })
    expect(costsEdge).toMatchObject({ monthlyAmount: 1900 })
  })

  it('clears an override when set back to the saved value and resets all overrides on reset', () => {
    const snapshot = sampleSnapshot()

    let scenario = createProjectionScenario(10)
    scenario = setScenarioMonthlyCostsOverride(scenario, snapshot, 2200)
    expect(scenarioDiffersFromSnapshot(scenario, snapshot)).toBe(true)

    scenario = setScenarioMonthlyCostsOverride(scenario, snapshot, 1500)
    expect(scenarioDiffersFromSnapshot(scenario, snapshot)).toBe(false)

    scenario = setScenarioAccountOverride(scenario, snapshot, 'checking', {
      balance: 9000,
      annualRate: 0.04,
    })
    expect(scenarioDiffersFromSnapshot(scenario, snapshot)).toBe(true)

    const reset = resetProjectionScenario(10)
    expect(scenarioDiffersFromSnapshot(reset, snapshot)).toBe(false)
    expect(
      runProjection(
        buildProjectionInputFromScenario(
          snapshot,
          reset,
          new Date(2026, 0, 10),
        ),
      ),
    ).toEqual(
      runProjection(
        buildProjectionInputFromScenario(
          snapshot,
          createProjectionScenario(10),
          new Date(2026, 0, 10),
        ),
      ),
    )
  })

  it('rejects invalid scenario overrides with the same validation rules as saved inputs', () => {
    const snapshot = sampleSnapshot()
    const scenario = createProjectionScenario(10)

    expect(() =>
      setScenarioAccountOverride(scenario, snapshot, 'checking', {
        balance: -1,
        annualRate: 0.01,
      }),
    ).toThrow(/balance/i)

    expect(() =>
      setScenarioAccountOverride(scenario, snapshot, 'checking', {
        balance: 1000,
        annualRate: -0.01,
      }),
    ).toThrow(/annual rate/i)

    expect(() =>
      setScenarioIncomeOverride(scenario, snapshot, 'paycheck', -100),
    ).toThrow(/monthly amount/i)

    expect(() =>
      setScenarioTransferOverride(
        scenario,
        snapshot,
        'paycheck-to-checking',
        0,
      ),
    ).toThrow(/positive/i)

    expect(() =>
      setScenarioMonthlyCostsOverride(scenario, snapshot, -1),
    ).toThrow(/monthly costs/i)

    expect(() => setScenarioHorizon(scenario, 0)).toThrow(/horizon/i)
    expect(() => setScenarioHorizon(scenario, 61)).toThrow(/horizon/i)
  })
})
