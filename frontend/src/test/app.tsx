// Renderiza o app de verdade (rotas + autenticação) num roteador em memória, com a API simulada.
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { AuthProvider } from '../contexts/AuthContext'
import { routes } from '../routes'

export const ADMIN = { id: 'a1', name: 'Luiz', email: 'luiz@feitoemcodigo.com.br' }

type Resposta = unknown | { status: number; body: unknown }
export type RotasApi = Record<string, Resposta | ((init: RequestInit) => Resposta)>

/** Simula a API. Chave = "MÉTODO /caminho" ou "/caminho" (GET). Sem rota: 404. Com `logado`, /auth/me devolve o admin. */
export function simularApi(rotas: RotasApi, { logado = true } = {}) {
  const chamadas: { metodo: string; caminho: string; init: RequestInit }[] = []
  const fetchFalso = vi.fn(async (url: string, init: RequestInit = {}) => {
    const caminho = String(url).replace(/^\/api/, '')
    const metodo = (init.method ?? 'GET').toUpperCase()
    chamadas.push({ metodo, caminho, init })
    const todas: RotasApi = {
      '/auth/me': logado ? { user: ADMIN } : { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Faça login para continuar.' } } },
      'POST /auth/logout': { status: 204, body: null },
      ...rotas,
    }
    const alvo = todas[`${metodo} ${caminho}`] ?? (metodo === 'GET' ? todas[caminho] : undefined)
    if (alvo === undefined) return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Não encontrado.' } }), { status: 404 })
    const r = typeof alvo === 'function' ? (alvo as (i: RequestInit) => Resposta)(init) : alvo
    const comStatus = r && typeof r === 'object' && 'status' in r && 'body' in r ? (r as { status: number; body: unknown }) : { status: 200, body: r }
    return comStatus.status === 204 ? new Response(null, { status: 204 }) : new Response(JSON.stringify(comStatus.body), { status: comStatus.status })
  })
  vi.stubGlobal('fetch', fetchFalso)
  return chamadas
}

export function abrirApp(url: string) {
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  render(<AuthProvider><RouterProvider router={router} /></AuthProvider>)
  return router
}
