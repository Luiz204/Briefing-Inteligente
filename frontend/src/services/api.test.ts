import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './api'

function responder(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })))
}

describe('apiRequest', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('devolve o corpo em respostas 2xx e chama /api', async () => {
    responder(200, { ok: true })
    await expect(apiRequest('/health')).resolves.toEqual({ ok: true })
    expect(fetch).toHaveBeenCalledWith('/api/health', expect.any(Object))
  })

  it('converte o erro padrão do backend em ApiError', async () => {
    responder(404, { error: { code: 'NOT_FOUND', message: 'Rota não encontrada' } })
    await expect(apiRequest('/x')).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Rota não encontrada' })
  })

  it('aceita status listados (503 do health) e informa falha de rede', async () => {
    responder(503, { status: 'degraded' })
    await expect(apiRequest('/health', { acceptStatuses: [503] })).resolves.toEqual({ status: 'degraded' })
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    const erro = await apiRequest('/health').catch((e: unknown) => e)
    expect(erro).toBeInstanceOf(ApiError)
    expect(erro).toMatchObject({ code: 'NETWORK_ERROR' })
  })
})
