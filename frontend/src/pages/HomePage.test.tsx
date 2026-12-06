import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HomePage } from './HomePage'

function responder(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
}
const saude = (database: 'up' | 'down') => ({ status: database === 'up' ? 'ok' : 'degraded', uptimeSeconds: 1, timestamp: '2026-12-06T12:00:00Z', database })

describe('HomePage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('mostra API online e banco conectado', async () => {
    responder(200, saude('up'))
    render(<HomePage />)
    expect(await screen.findByText('Online')).toBeInTheDocument()
    expect(screen.getByText('Conectado')).toBeInTheDocument()
  })

  it('mostra banco sem conexão quando a API responde 503', async () => {
    responder(503, saude('down'))
    render(<HomePage />)
    expect(await screen.findByText('Sem conexão')).toBeInTheDocument()
    expect(screen.getByText('Online')).toBeInTheDocument()
  })

  it('mostra API indisponível sem rede', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    render(<HomePage />)
    expect(await screen.findByText('Indisponível')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível conectar à API.')
  })
})

describe('HomePage: verificar novamente', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('consulta a API de novo e atualiza o status', async () => {
    responder(503, saude('down'))
    render(<HomePage />)
    expect(await screen.findByText('Sem conexão')).toBeInTheDocument()
    responder(200, saude('up'))
    screen.getByRole('button', { name: 'Verificar novamente' }).click()
    expect(await screen.findByText('Conectado')).toBeInTheDocument()
  })
})
