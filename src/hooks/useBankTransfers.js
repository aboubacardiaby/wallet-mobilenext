import { useCallback, useState } from 'react'
import api from '../api/client'
import useRemembered from './useRemembered'

// Our bank accounts in the customer's currency, and their transfers that are still going on.
// Both are null until the first answer.
export default function useBankTransfers() {
  const [data, setData] = useRemembered('bankTransfers', { accounts: null, transfers: null })
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(() => (
    api.get('bank-transfers')
      .then(({ data: fresh }) => { setData(fresh); setFailed(false) })
      .catch(() => setFailed(true))
  ), [setData])
  return { ...data, failed, refresh }
}
