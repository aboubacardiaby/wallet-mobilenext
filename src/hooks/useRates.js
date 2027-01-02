import { useCallback, useState, useSyncExternalStore } from 'react'
import { useFocusEffect } from '@react-navigation/native'
import api from '../api/client'

const REFRESH_MS = 5 * 60 * 1000
const FRESH_MS = 60 * 1000 // loaded this recently, a page that opens does not ask again

// One set of rates for all pages: what Home has loaded, Exchange shows at once.
let store = { rates: null, fetchedAt: null, previous: null, failed: false }
let loadedAt = 0
let running = null // one question to the server at a time, also when two pages ask
const pages = new Set()

const subscribe = (page) => { pages.add(page); return () => pages.delete(page) }
const read = () => store
function put(next) {
  store = next
  pages.forEach(page => page())
}

async function ask() {
  try {
    // XOF is only the unit the list comes in: the server has the most digits for it.
    const { data: next } = await api.get('exchange/rates?base=XOF')
    loadedAt = Date.now()
    // The same rates again: nothing on the page needs to be drawn again.
    if (store.fetchedAt === next.fetched_at && !store.failed) return
    put({
      rates: next.rates,
      fetchedAt: next.fetched_at,
      previous: store.fetchedAt && store.fetchedAt !== next.fetched_at ? store.rates : store.previous,
      failed: false,
    })
  } catch {
    if (!store.failed) put({ ...store, failed: true })
  }
}
const load = () => (running ??= ask().finally(() => { running = null }))

// Live exchange rates of all currencies. They update unseen when a page opens and every five
// minutes while it stays open. `loading` is only true after someone asked with `refresh`.
// After a failed load the last rates stay, and `failed` is true.
export default function useRates() {
  const data = useSyncExternalStore(subscribe, read, read)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    await load()
    setLoading(false)
  }, [])

  useFocusEffect(useCallback(() => {
    if (Date.now() - loadedAt > FRESH_MS) load()
    const timer = setInterval(load, REFRESH_MS)
    return () => clearInterval(timer)
  }, []))

  return { ...data, loading, refresh }
}
