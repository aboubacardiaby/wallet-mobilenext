const OUTGOING_TYPES = new Set(['send', 'remittance', 'cash_pickup', 'wave_pickup', 'cash_out'])
// Not from or to another person, so "Sent" and "Received" would be wrong.
const OWN_NAME = new Set(['cash_in', 'cash_out', 'bank_transfer', 'agent_balance'])

// Both people in a transfer get the same record from the API, so whether it was
// sent or received depends on who is looking at it.
export function transactionView(tx, userId) {
  const extra = tx.extra_data || {}
  const isFrom = !!userId && tx.from_user_id === userId
  const isTo = !!userId && tx.to_user_id === userId
  const isDebit = isFrom !== isTo ? isFrom : OUTGOING_TYPES.has(tx.type)
  const hasOwnName = OWN_NAME.has(tx.type)
  // The receiver gets the amount after the fee, in their own currency.
  const gotTransfer = !isDebit && extra.received_amount != null

  return {
    ...extra,
    ...tx,
    isDebit,
    kind: hasOwnName ? tx.type : isDebit ? 'send' : 'receive',
    shownAmount: gotTransfer ? extra.received_amount : tx.amount,
    shownCurrency: (gotTransfer && extra.recv_currency) || tx.currency,
  }
}
