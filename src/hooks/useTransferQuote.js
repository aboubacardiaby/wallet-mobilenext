import { useState, useEffect, useCallback, useRef } from 'react'
import api from '../api/client'

// The server's price for a transfer, asked again shortly after something changes.
// `quote` belongs to this phone number and tells who gets the money. `price` is the same answer, but only
// while it is for exactly this amount, so an old fee is never shown next to a new amount.
export default function useTransferQuote(phone, amount, sendCcy, recvCcy, toWallet = true) {
  const [answer, setAnswer] = useState(null) // { phone, key, data }
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const latest = useRef(0)

  const amt = parseFloat(amount)
  const key = [phone, amt, sendCcy, recvCcy, toWallet].join('|')
  const ready = amt > 0 && !!sendCcy && !!recvCcy

  const refresh = useCallback(async () => {
    const turn = ++latest.current
    setFailed(false)
    if (!ready) return setLoading(false)
    setLoading(true)
    try {
      const { data } = await api.get('transfer/quote', {
        params: { to_phone: phone || undefined, amount: amt, recv_currency: recvCcy, to_wallet: toWallet },
      })
      if (turn === latest.current) setAnswer({ phone, key, data })
    } catch (err) {
      if (turn === latest.current) setFailed(true)
      console.warn('Quote failed:', err.message)
    } finally {
      if (turn === latest.current) setLoading(false)
    }
  }, [key, ready])

  useEffect(() => {
    const t = setTimeout(refresh, 600)
    return () => clearTimeout(t)
  }, [refresh])

  const price = ready && answer?.key === key ? answer.data : null
  return {
    quote: ready && phone && answer?.phone === phone ? answer.data : null,
    price,
    loading,
    failed: failed && !price,
    refresh,
  }
}
