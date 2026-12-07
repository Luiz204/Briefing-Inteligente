import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { tokenFromHash } from '../services/public-briefing.service'
import { abrirApp, simularApi } from '../test/app'

const TOKEN = 'T'.repeat(43)

describe('página do link do cliente (/responder)', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lê o token do fragmento da URL', () => {
    expect(tokenFromHash(`#t=${TOKEN}`)).toBe(TOKEN)
    expect(tokenFromHash('#t=curto')).toBeNull()
    expect(tokenFromHash('')).toBeNull()
  })

  it('abre sem login, envia o token no cabeçalho e cumprimenta o cliente', async () => {
    const chamadas = simularApi(
      { '/public/briefing': { briefing: { clientName: 'Ana', companyName: 'Mercadinho', segment: 'Comércio', status: 'CREATED', linkExpiresAt: null }, questionnaires: [{ title: 'U', kind: 'UNIVERSAL', sections: [{ key: 's', title: 'S', description: null, order: 1, questions: [{ key: 'a' }, { key: 'b' }] }] }], answers: {} } },
      { logado: false },
    )
    abrirApp(`/responder#t=${TOKEN}`)
    expect(await screen.findByRole('heading', { name: 'Olá, Ana!' })).toBeInTheDocument()
    expect(screen.getByText(/São 2 perguntas, em 1 etapas/)).toBeInTheDocument()
    const req = chamadas.find((c) => c.caminho === '/public/briefing')!
    expect((req.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
    expect(req.caminho).not.toContain(TOKEN)
  })

  it.each([
    [410, 'LINK_EXPIRED', 'Este link expirou. Peça um novo link a quem enviou o questionário.'],
    [409, 'BRIEFING_SUBMITTED', 'Este questionário já foi enviado. Obrigado!'],
    [404, 'LINK_NOT_FOUND', 'Link inválido. Confira o endereço recebido ou peça um novo link.'],
  ])('status %i mostra a mensagem da API', async (status, code, message) => {
    simularApi({ '/public/briefing': { status, body: { error: { code, message } } } }, { logado: false })
    abrirApp(`/responder#t=${TOKEN}`)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('sem token na URL: link inválido, sem chamar a API', async () => {
    const chamadas = simularApi({}, { logado: false })
    abrirApp('/responder')
    expect(await screen.findByRole('alert')).toHaveTextContent('Link inválido')
    expect(chamadas.some((c) => c.caminho === '/public/briefing')).toBe(false)
  })
})
