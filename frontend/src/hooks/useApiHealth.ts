import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../services/api'
import { fetchHealth } from '../services/health.service'
import type { HealthStatus } from '../types/api'

interface ApiHealthState {
  health: HealthStatus | null
  error: string | null
  loading: boolean
  refresh: () => void
}

export function useApiHealth(): ApiHealthState {
  const [health, setHealth] = useState<HealthStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    fetchHealth()
      .then((h) => { if (ativo) { setHealth(h); setError(null) } })
      .catch((e: unknown) => {
        if (!ativo) return
        setHealth(null)
        setError(e instanceof ApiError ? e.message : 'Erro inesperado ao consultar a API.')
      })
      .finally(() => { if (ativo) setLoading(false) })
    return () => { ativo = false }
  }, [tentativa])

  const refresh = useCallback(() => {
    setLoading(true)
    setTentativa((t) => t + 1)
  }, [])
  return { health, error, loading, refresh }
}
