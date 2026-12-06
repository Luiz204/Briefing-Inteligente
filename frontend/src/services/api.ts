// Cliente HTTP da API: base configurável (VITE_API_URL), JSON e erros no formato padrão do backend.
import type { ApiErrorBody } from '../types/api'

const BASE_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

function isApiErrorBody(body: unknown): body is ApiErrorBody {
  if (typeof body !== 'object' || body === null || !('error' in body)) return false
  const { error } = body
  return typeof error === 'object' && error !== null && 'code' in error && 'message' in error
}

interface RequestOptions extends RequestInit {
  /** Status além de 2xx cujo corpo é uma resposta válida (ex.: 503 do health). */
  acceptStatuses?: number[]
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { acceptStatuses = [], headers, ...init } = options
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...headers },
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível conectar à API.')
  }

  const body: unknown = await response.json().catch(() => null)
  if (response.ok || acceptStatuses.includes(response.status)) return body as T
  if (isApiErrorBody(body)) throw new ApiError(response.status, body.error.code, body.error.message, body.error.details)
  throw new ApiError(response.status, 'HTTP_ERROR', `Erro ${response.status} ao chamar a API.`)
}
