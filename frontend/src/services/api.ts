// Cliente HTTP da API: base configurável (VITE_API_URL), JSON, cookie de sessão e erros no formato padrão do backend.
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

/** Chamado quando uma rota administrativa responde 401 (sessão ausente ou expirada). */
let aoPerderSessao: (() => void) | null = null
export function onUnauthorized(handler: (() => void) | null): void {
  aoPerderSessao = handler
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  /** Status além de 2xx cujo corpo é uma resposta válida (ex.: 503 do health). */
  acceptStatuses?: number[]
  /** Corpo enviado como JSON. */
  json?: unknown
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { acceptStatuses = [], headers, json, ...init } = options
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      credentials: 'same-origin',
      ...init,
      headers: { Accept: 'application/json', ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...headers },
      ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
    })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Não foi possível conectar à API.')
  }

  if (response.status === 204) return undefined as T
  const body: unknown = await response.json().catch(() => null)
  if (response.ok || acceptStatuses.includes(response.status)) return body as T
  const erro = isApiErrorBody(body)
    ? new ApiError(response.status, body.error.code, body.error.message, body.error.details)
    : new ApiError(response.status, 'HTTP_ERROR', `Erro ${response.status} ao chamar a API.`)
  if (erro.code === 'UNAUTHENTICATED') aoPerderSessao?.()
  throw erro
}
