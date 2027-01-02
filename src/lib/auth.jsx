/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getProfile, login, setMe } from './data.js'
import { logout, remembered } from './server.js'
import { clearLoaded } from './useLoad.js'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// One message for every failure, so the page never tells which part was wrong
export const LOGIN_ERROR = 'Login failed. Check your username or email, and your password. Capital and small letters must match exactly.'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(() => !remembered())

  const apply = useCallback((next) => {
    setMe(next)
    setUser(next)
  }, [])

  useEffect(() => {
    if (ready) return
    getProfile(remembered()).catch(() => null).then((found) => { apply(found ?? null); setReady(true) })
  }, [ready, apply])

  // The sign-in ended (not used for 30 days, or the password was changed)
  useEffect(() => {
    const end = () => { clearLoaded(); apply(null) }
    window.addEventListener('sms-signed-out', end)
    return () => window.removeEventListener('sms-signed-out', end)
  }, [apply])

  const value = useMemo(() => ({
    user,
    async signIn(role, email, password) {
      const found = await login(email, password, role)
      // The chosen tab must match the real role of the account
      if (!found || found.role !== role) throw new Error(LOGIN_ERROR)
      clearLoaded()
      apply(found)
    },
    signOut() { clearLoaded(); apply(null); logout() },
    async refresh() { apply(await getProfile(user.id)) },
  }), [user, apply])

  return ready ? <AuthContext.Provider value={value}>{children}</AuthContext.Provider> : null
}
