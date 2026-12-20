import axios from 'axios'
import { Platform } from 'react-native'
import { clearSession, read, saveTokens } from '../utils/session'

// Set EXPO_PUBLIC_API_URL in .env. It is written into the app at build time.
const baseURL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1'

// Phones refuse plain http in a release build, so every request would fail without a clear reason.
if (!__DEV__ && Platform.OS !== 'web' && !baseURL.startsWith('https://')) {
  throw new Error('Set EXPO_PUBLIC_API_URL to the https address of the API before making a release build.')
}

// Without a limit, a weak connection would leave a screen loading forever.
const api = axios.create({ baseURL, timeout: 30000, headers: { 'Content-Type': 'application/json' } })

let onSessionEnd = () => {}
export const setSessionEndHandler = (fn) => { onSessionEnd = fn }

// A refresh token works once, so requests that fail together must share one refresh.
let refreshing = null

async function refreshSession() {
  const refreshToken = await read('refresh_token')
  if (!refreshToken) return null
  try {
    const { data } = await axios.post(`${baseURL}/auth/refresh`, null, {
      headers: { 'X-Refresh-Token': refreshToken }, timeout: 30000,
    })
    await saveTokens(data.token, data.refresh_token)
    return data.token
  } catch (err) {
    if ([401, 403].includes(err.response?.status)) return null
    throw err   // offline or server trouble: the session may still be good
  }
}

api.interceptors.request.use(async (config) => {
  if (!config.headers.Authorization) {
    const token = await read('token')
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
      await clearSession()
      onSessionEnd()
    }
    return Promise.reject(err)
  }
)

export default api
