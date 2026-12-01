/* eslint-disable react-refresh/only-export-components -- provider, hook and context are one unit, same shape as toast.jsx */

import { createContext, useContext, useEffect, useState } from 'react'
import { api } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    api('/api/auth/me')
      .then((res) => {
        if (res.ok && res.data?.loggedIn) {
          setUser({
            id: res.data.id || null,
            username: res.data.username,
            email: res.data.email,
            role: res.data.role || 'customer',
            avatar: res.data.avatar || '',
          })
        }
      })
      .catch(() => {})
      .finally(() => setReady(true))
  }, [])

  const logout = async () => {
    await api('/api/auth/logout', {})
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, setUser, logout, ready }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
