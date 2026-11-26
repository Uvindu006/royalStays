import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import axios from 'axios'

const API_URL = 'http://localhost:4000/api'
const AuthContext = createContext(null)

function clearCachedIdentity() {
  sessionStorage.removeItem('role')
  sessionStorage.removeItem('user_id')
  sessionStorage.removeItem('hotel_id')
}

function clearTabSession() {
  sessionStorage.removeItem('auth_token')
  clearCachedIdentity()
}

async function cacheNonAuthoritativeProfile(user) {
  clearCachedIdentity()
  if (!user) return

  // These values only support older UI components. Route and API authorization
  // always use the verified server session, never cached profile values.
  sessionStorage.setItem('role', user.role)
  sessionStorage.setItem('user_id', String(user.user_id))

  try {
    if (user.role === 'owner') {
      const { data } = await axios.get(`${API_URL}/owner/has-hotel/${user.user_id}`)
      if (data.hotel_id) sessionStorage.setItem('hotel_id', String(data.hotel_id))
    } else if (user.role === 'worker') {
      const { data } = await axios.get(`${API_URL}/worker/my-hotel/${user.user_id}`)
      if (data.hotel_id) sessionStorage.setItem('hotel_id', String(data.hotel_id))
    }
  } catch {
    sessionStorage.removeItem('hotel_id')
  }
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null)
  const [loading, setLoading] = useState(true)

  const setUser = async (nextUser, token) => {
    if (nextUser && !token) throw new Error('Login response did not include a session token')
    if (nextUser) sessionStorage.setItem('auth_token', token)
    if (!nextUser) clearTabSession()
    await cacheNonAuthoritativeProfile(nextUser)
    if (!nextUser || sessionStorage.getItem('auth_token') === token) {
      setUserState(nextUser)
    }
  }

  useEffect(() => {
    let active = true
    let ready = false
    let tabId = sessionStorage.getItem('tab_id') || crypto.randomUUID()
    sessionStorage.setItem('tab_id', tabId)
    const instanceId = crypto.randomUUID()
    const nonce = crypto.randomUUID()
    const channel = typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel('royalstays-tabs')
    let duplicatedTab = false

    if (channel) {
      channel.onmessage = event => {
        const message = event.data
        if (message?.tabId !== tabId || message.instanceId === instanceId) return
        if (message.type === 'probe' && sessionStorage.getItem('auth_token')) {
          channel.postMessage({
            type: 'occupied', tabId, nonce: message.nonce, instanceId, ready,
          })
        }
        if (message.type === 'occupied' && message.nonce === nonce
          && (message.ready || message.instanceId < instanceId)) {
          duplicatedTab = true
        }
      }
    }

    const load = async () => {
      if (channel && sessionStorage.getItem('auth_token')) {
        channel.postMessage({ type: 'probe', tabId, nonce, instanceId })
        await new Promise(resolve => setTimeout(resolve, 200))
        if (duplicatedTab) {
          // Browsers can copy sessionStorage when a tab is duplicated. Keep the
          // original tab's server session and ask this tab to sign in separately.
          clearTabSession()
          tabId = crypto.randomUUID()
          sessionStorage.setItem('tab_id', tabId)
        }
      }
      if (!sessionStorage.getItem('auth_token')) {
        clearCachedIdentity()
        if (active) setLoading(false)
        ready = true
        return
      }
      try {
        const token = sessionStorage.getItem('auth_token')
        const { data } = await axios.get(`${API_URL}/auth/me`)
        await cacheNonAuthoritativeProfile(data.user)
        if (active && sessionStorage.getItem('auth_token') === token) {
          setUserState(data.user)
        }
      } catch {
        clearTabSession()
        if (active) setUserState(null)
      } finally {
        if (active) setLoading(false)
        ready = true
      }
    }

    const handleUnauthorized = () => {
      clearTabSession()
      setUserState(null)
    }

    load()
    window.addEventListener('royalstays:unauthorized', handleUnauthorized)
    return () => {
      active = false
      window.removeEventListener('royalstays:unauthorized', handleUnauthorized)
      channel?.close()
    }
  }, [])

  const logout = async () => {
    try {
      await axios.post(`${API_URL}/auth/logout`)
    } catch (error) {
      if (error.response?.status !== 401) throw error
    }
    await setUser(null)
  }

  const value = useMemo(
    () => ({ user, loading, setUser, logout }),
    [user, loading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
