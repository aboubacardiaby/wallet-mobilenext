import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import api, { SESSION_KEYS, setSessionEndHandler } from '../api/client'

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
        const [storedToken, storedUser] = await AsyncStorage.multiGet(['token', 'user'])
        if (storedToken[1]) setToken(storedToken[1])
        if (storedUser[1]) setUser(JSON.parse(storedUser[1]))
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    restore()
  }, [clear])

  const saveSession = useCallback(async (newToken, newUser, refreshToken) => {
    await AsyncStorage.multiSet([
      ['token', newToken],
      ['refresh_token', refreshToken || ''],
      ['user', JSON.stringify(newUser)],
    ])
    setToken(newToken)
    setUser(newUser)
  }, [])

  const logout = useCallback(async () => {
    await AsyncStorage.multiRemove(SESSION_KEYS)
    clear()
  }, [clear])

  const refreshProfile = useCallback(async () => {
    try {
      const { data } = await api.get('/user/profile')
      if (!(await AsyncStorage.getItem('token'))) return   // signed out meanwhile
      const updated = data.user
      await AsyncStorage.setItem('user', JSON.stringify(updated))
      setUser(updated)
      return updated
    } catch { /* ignore */ }
  }, [])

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
