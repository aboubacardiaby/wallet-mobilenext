import { useCallback, useState } from 'react'
import { useAuth } from '../context/AuthContext'

// Like useState, but the last value is still there when another page opens, so the page starts
// complete and nothing moves when the fresh answer comes. It belongs to one user only.
const memory = {} // name: { user, value }

export default function useRemembered(name, empty) {
  const { user } = useAuth()
  const id = user?.id ?? null
  const [value, setValue] = useState(() => (id !== null && memory[name]?.user === id ? memory[name].value : empty))
  const remember = useCallback(next => setValue(old => {
    const now = typeof next === 'function' ? next(old) : next
    memory[name] = { user: id, value: now }
    return now
  }), [name, id])
  return [value, remember]
}
