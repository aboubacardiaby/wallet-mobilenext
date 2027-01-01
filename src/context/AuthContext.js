import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Toast from 'react-native-toast-message'
import api, { setUnauthorizedHandler } from '../api/client'
import { stopPush } from '../utils/push'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const restore = async () => {
      try {
        const [storedToken, storedUser] = await AsyncStorage.multiGet(['token', 'user'])
        if (storedToken[1]) setToken(storedToken[1])
        if (storedUser[1]) setUser(JSON.parse(storedUser[1]))
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    restore()
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      stopPush()
      setToken(null)
      setUser(null)
      Toast.show({ type: 'error', text1: 'Session expired', text2: 'Please sign in again.' })
    })
  }, [])

  const saveSession = useCallback(async (newToken, newUser) => {
    await AsyncStorage.multiSet([
      ['token', newToken],
      ['user', JSON.stringify(newUser)],
    ])
    setToken(newToken)
    setUser(newUser)
  }, [])

  const logout = useCallback(async () => {
    await stopPush() // first, while the server still knows who this is
    await AsyncStorage.multiRemove(['token', 'user'])
    setToken(null)
    setUser(null)
  }, [])

  const refreshProfile = useCallback(async () => {
    try {
      const { data } = await api.get('user/profile')
      const updated = data.user
      // The account stays 'pending' from sign up until the review, also after the ID was sent.
      // Only the submission tells the two apart.
      if (updated.kyc_status === 'pending') {
        const kyc = await api.get('kyc/status')
        if (['pending', 'under_review'].includes(kyc.data.submission?.status)) updated.kyc_status = 'under_review'
      }
      await AsyncStorage.setItem('user', JSON.stringify(updated))
      setUser(updated)
      return updated
    } catch { /* ignore */ }
  }, [])

  // Login returns only basic details, so load the rest (country, email, ...).
  useEffect(() => {
    if (token) refreshProfile()
  }, [token, refreshProfile])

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
