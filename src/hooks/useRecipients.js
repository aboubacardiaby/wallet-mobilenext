import { useState, useEffect, useCallback } from 'react'
import api from '../api/client'
import useRemembered from './useRemembered'

const NOBODY = []

// Fetch and manage the current user's saved recipients.
export default function useRecipients() {
  const [recipients, setRecipients] = useRemembered('recipients', NOBODY)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('user/recipients')
      setRecipients(data.recipients || [])
    } catch (err) {
      console.warn('Failed to load recipients:', err.message)
    } finally {
      setLoading(false)
    }
  }, [setRecipients])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { recipients, setRecipients, loading, refresh }
}
