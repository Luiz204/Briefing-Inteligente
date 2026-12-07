// Sessão do administrador no frontend. A sessão de verdade é o cookie HttpOnly (que o JavaScript não lê):
// aqui só guardamos quem está logado, consultando GET /api/auth/me.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { onUnauthorized } from '../services/api'
import * as authApi from '../services/auth.service'
import type { AdminUser } from '../types/auth'

interface AuthState {
  user: AdminUser | null
  /** true enquanto confere a sessão ao abrir o app */
  checking: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let ativo = true
    authApi
      .fetchMe()
      .then((r) => { if (ativo) setUser(r.user) })
      .catch(() => { if (ativo) setUser(null) })
      .finally(() => { if (ativo) setChecking(false) })
    // Qualquer 401 de rota administrativa (sessão expirada) desloga e leva ao login.
    onUnauthorized(() => setUser(null))
    return () => {
      ativo = false
      onUnauthorized(null)
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await authApi.login(email, password)
    setUser(r.user)
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo(() => ({ user, checking, login, logout }), [user, checking, login, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- o hook acompanha o provider
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}
