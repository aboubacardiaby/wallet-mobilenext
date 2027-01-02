import { useCallback, useState } from 'react'
import api from '../api/client'
import useRemembered from './useRemembered'

// The banks a customer can pay from right away. `banks` is null until the first answer, and empty
// where this is not possible. `notice` is there while it is only a test.
export default function useBankPayments() {
  const [data, setData] = useRemembered('bankPayments', { banks: null, notice: null })
  const [failed, setFailed] = useState(false)
  const refresh = useCallback(() => (
    api.get('bank-payments')
      .then(({ data: fresh }) => { setData(fresh); setFailed(false) })
      .catch(() => setFailed(true))
  ), [setData])
  return { ...data, failed, refresh }
}
