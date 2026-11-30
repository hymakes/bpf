import type { NodeTypes } from '@xyflow/react'
import { AccountNode } from './AccountNode'
import { CostsNode } from './CostsNode'
import { IncomeNode } from './IncomeNode'

export const accountMapNodeTypes = {
  account: AccountNode,
  income: IncomeNode,
  costs: CostsNode,
} as NodeTypes
