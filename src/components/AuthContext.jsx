import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('balalahari_token')
    if (!token) {
      setLoading(false)
      return
    }
    api('/auth/me')
      .then(setSession)
      .catch(() => {
        localStorage.removeItem('balalahari_token')
        setSession(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const login = async (payload) => {
    const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(payload) })
    localStorage.setItem('balalahari_token', result.access_token)
    localStorage.setItem('balalahari_school', payload.school_slug)
    setSession({ user: result.user, school: result.school })
    return result
  }

  const logout = () => {
    localStorage.removeItem('balalahari_token')
    setSession(null)
  }

  const value = useMemo(() => ({ session, loading, login, logout, setSession }), [session, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}
