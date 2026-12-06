/** Formato padrão de erro da API: { error: { code, message, details? } } */
export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown }
}

/** Resposta de GET /api/health */
export interface HealthStatus {
  status: 'ok' | 'degraded'
  uptimeSeconds: number
  timestamp: string
  database: 'up' | 'down'
}
