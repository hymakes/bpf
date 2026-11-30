import { describe, expect, it } from 'vitest'
import rawAccountTypes from '@/domain/accountTypes.json'
import {
  accountTypes,
  accountTypesById,
  parseAccountTypes,
} from '@/domain/accountTypes'

const v1Ids = ['cash', 'savings', '401k', 'hsa', 'brokerage', 'roth-ira']

function issuePaths(value: unknown) {
  const result = parseAccountTypes(value)
  return result.ok ? [] : result.issues.map((issue) => issue.path)
}

describe('parseAccountTypes', () => {
  it('accepts the shipped v1 config', () => {
    const result = parseAccountTypes(rawAccountTypes)

    expect(result.ok).toBe(true)
    if (!result.ok) {
      return
    }

    expect(result.accountTypes.map((type) => type.id)).toEqual(v1Ids)

    const byId = new Map(result.accountTypes.map((type) => [type.id, type]))
    expect(byId.get('cash')).toMatchObject({ category: 'cash' })
    expect(byId.get('savings')).toMatchObject({ category: 'cash' })
    expect(byId.get('401k')).toMatchObject({
      category: 'investment',
      taxAdvantaged: true,
      defaultTaxOnWithdrawal: true,
    })
    expect(byId.get('hsa')).toMatchObject({
      category: 'investment',
      taxAdvantaged: true,
      defaultTaxOnWithdrawal: true,
    })
    expect(byId.get('brokerage')).toMatchObject({
      category: 'investment',
      taxAdvantaged: false,
      defaultTaxOnWithdrawal: true,
    })
    expect(byId.get('roth-ira')).toMatchObject({
      category: 'investment',
      taxAdvantaged: true,
      defaultTaxOnWithdrawal: false,
    })
  })

  it('rejects an unknown category', () => {
    const bad = [
      {
        id: 'cash',
        label: 'Cash',
        category: 'liquid',
        taxAdvantaged: false,
        defaultTaxOnWithdrawal: false,
      },
    ]

    expect(issuePaths(bad)).toContain('[0].category')
  })

  it('rejects a missing required field', () => {
    const bad = [
      {
        id: 'cash',
        label: 'Cash',
        category: 'cash',
        defaultTaxOnWithdrawal: false,
      },
    ]

    expect(issuePaths(bad)).toContain('[0].taxAdvantaged')
  })

  it('rejects duplicate ids', () => {
    const bad = [
      ...rawAccountTypes,
      {
        ...rawAccountTypes[0],
      },
    ]

    expect(issuePaths(bad)).toContain('[6].id')
  })

  it('rejects a config missing a required v1 type', () => {
    const bad = rawAccountTypes.filter((type) => type.id !== 'roth-ira')

    expect(issuePaths(bad)).toContain('$')
  })
})

describe('shipped account types', () => {
  it('exposes the v1 types by id', () => {
    expect(accountTypes.map((type) => type.id)).toEqual(v1Ids)
    expect(accountTypesById.get('roth-ira')?.label).toBe('Roth IRA')
  })
})
