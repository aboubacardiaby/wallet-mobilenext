import { useCallback, useState } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import api from '../api/client'

const REFRESH_MS = 5 * 60 * 1000

// Live exchange rates of all currencies. They load again when the page opens and every five
// minutes while it stays open. After a failed load the last rates stay, and `failed` is true.
export default function useRates() {
  const [data, setData] = useState({ rates: null, fetchedAt: null, previous: null })
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      // XOF is only the unit the list comes in: the server has the most digits for it.
      const { data: next } = await api.get('exchange/rates?base=XOF')
      setData(old => ({
        rates: next.rates,
        fetchedAt: next.fetched_at,
        previous: old.fetchedAt && old.fetchedAt !== next.fetched_at ? old.rates : old.previous,
      }))
      setFailed(false)
    } catch {
      setFailed(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useFocusEffect(useCallback(() => {
    refresh()
    const timer = setInterval(refresh, REFRESH_MS)
    return () => clearInterval(timer)
  }, [refresh]))

  return { ...data, loading, failed, refresh }
}
