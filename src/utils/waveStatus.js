import api from '../api/client'

const isWaiting = tx => tx.type === 'wave_pickup' && tx.status === 'pending'

// Wave can take a while. The server asks Wave how each waiting transfer ended and returns its new status.
// Gives back the same list when nothing changed.
export async function updateWave(txs, userId) {
  const waiting = txs.filter(tx => isWaiting(tx) && tx.from_user_id === userId).slice(0, 5)
  if (!waiting.length) return txs
  const answers = await Promise.all(waiting.map(tx => waveStatus(tx.transaction_ref)))
  const changed = new Map(waiting.map((tx, i) => [tx.id, answers[i]]).filter(([, a]) => a && a.status !== 'pending'))
  return changed.size ? txs.map(tx => (changed.has(tx.id) ? { ...tx, status: changed.get(tx.id).status } : tx)) : txs
}

export async function waveStatus(transactionRef) {
  try {
    const { data } = await api.post(`transfer/wave/${transactionRef}/check`)
    return data
  } catch { return null }
}
