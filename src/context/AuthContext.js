import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import api, { setSessionEndHandler } from '../api/client'
import { clearSession, read, removeOldCopies, saveTokens, saveUser } from '../utils/session'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  const clear = useCallback(() => { setToken(null); setUser(null) }, [])

  useEffect(() => {
    setSessionEndHandler(clear)
    const restore = async () => {
      try {
        await removeOldCopies()
        const [storedToken, storedUser] = await Promise.all([read('token'), read('user')])
        if (storedUser) setUser(JSON.parse(storedUser))
        if (storedToken) setToken(storedToken)
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    restore()
  }, [clear])

  const updateUser = useCallback(async (next) => {
    await saveUser(next)
    setUser(next)
  }, [])

  const saveSession = useCallback(async (newToken, newUser, refreshToken) => {
    await saveTokens(newToken, refreshToken)
    await updateUser(newUser)
    setToken(newToken)
  }, [updateUser])

  const logout = useCallback(async () => {
    await clearSession()
    clear()
  }, [clear])

  const refreshProfile = useCallback(async () => {
    try {
      const { data } = await api.get('/user/profile')
      if (!(await read('token'))) return   // signed out meanwhile
      await updateUser(data.user)
      return data.user
    } catch { /* ignore */ }
  }, [updateUser])

  // Login returns only part of the profile: no user_type, country or currency.
  useEffect(() => { if (token) refreshProfile() }, [token, refreshProfile])

  return (
    <AuthContext.Provider value={{
      user, token, loading,
      saveSession, logout, refreshProfile,
      isAuthenticated: !!token,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
