import { useCallback, useState } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import api from '../api/client'

// Money requests that are still waiting: direction 'in' is for this person to pay, 'out' is one they made.
export default function useMoneyRequests() {
  const [requests, setRequests] = useState([])

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('transfer/pending')
      setRequests((data.pending_requests || []).filter(r => r.direction))
    } catch { /* keep what is shown */ }
  }, [])

  useFocusEffect(useCallback(() => { refresh() }, [refresh]))

  return { requests, refresh }
}
