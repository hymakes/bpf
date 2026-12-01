import type { CostsEdgeReason } from '@/domain/costs'

export function unfundedMessage(reason: CostsEdgeReason): string {
  if (reason === 'funder-missing') {
    return 'The Costs Funding Account no longer exists. Choose a cash or savings Account.'
  }
  if (reason === 'funder-not-cash') {
    return 'The Costs Funding Account is no longer a cash or savings Account. Choose another Account.'
  }
  return 'Choose a cash or savings Account so Monthly Costs leave your cash flow.'
}
