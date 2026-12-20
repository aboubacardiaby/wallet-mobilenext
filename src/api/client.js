import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

// Set EXPO_PUBLIC_API_URL in .env. It is written into the app at build time.
const baseURL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1'

const api = axios.create({ baseURL, headers: { 'Content-Type': 'application/json' } })

export const SESSION_KEYS = ['token', 'refresh_token', 'user']

let onSessionEnd = () => {}
export const setSessionEndHandler = (fn) => { onSessionEnd = fn }

// A refresh token works once, so requests that fail together must share one refresh.
let refreshing = null

async function refreshSession() {
  const refreshToken = await AsyncStorage.getItem('refresh_token')
  if (!refreshToken) return null
  try {
    const { data } = await axios.post(`${baseURL}/auth/refresh`, null, {
      headers: { 'X-Refresh-Token': refreshToken },
    })
    await AsyncStorage.multiSet([['token', data.token], ['refresh_token', data.refresh_token]])
    return data.token
  } catch (err) {
    if ([401, 403].includes(err.response?.status)) return null
    throw err   // offline or server trouble: the session may still be good
  }
}

api.interceptors.request.use(async (config) => {
  if (!config.headers.Authorization) {
    const token = await AsyncStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const { config, response } = err
    // Validation errors arrive as a list; screens show `detail` as text.
    if (Array.isArray(response?.data?.detail)) {
      response.data.detail = response.data.detail
        .map(e => `${e.loc?.[e.loc.length - 1] ?? 'value'}: ${e.msg}`)
        .join(', ')
    }
    // A 401 from /auth/... means a wrong PIN or code, not an ended session.
    if (response?.status === 401 && config && !config.url.startsWith('/auth/')) {
      if (!config.retriedAfterRefresh) {
        let token
        try {
          refreshing = refreshing ?? refreshSession().finally(() => { refreshing = null })
          token = await refreshing
        } catch {
          return Promise.reject(err)
        }
        if (token) {
          config.retriedAfterRefresh = true
          config.headers.Authorization = `Bearer ${token}`
          return api(config)
        }
      }
      await AsyncStorage.multiRemove(SESSION_KEYS)
      onSessionEnd()
    }
    return Promise.reject(err)
  }
)

export default api
