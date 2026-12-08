import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrirApp, simularApi } from '../test/app'
import { SEGMENTOS } from '../test/fixtures'
import type { BriefingDetail } from '../types/briefing'

const DETALHE: BriefingDetail = {
  id: '11111111-1111-1111-1111-111111111111',
  clientName: 'Ana Souza',
  companyName: 'Mercadinho da Ana',
  email: 'ana@mercadinho.com.br',
  phone: null,
  segment: { slug: 'comercio', name: 'Comércio' },
  status: 'CREATED',
  linkState: 'valid',
  linkExpiresAt: '2027-01-06T12:00:00.000Z',
  createdAt: '2026-12-07T12:00:00.000Z',
  submittedAt: null,
  startedAt: null,
  answeredQuestions: 0,
  questionnaire: {
    contentHash: 'a'.repeat(64),
    createdAt: '2026-12-07T12:00:00.000Z',
    questionnaires: [
      { slug: 'universal', title: 'Questionário universal', kind: 'UNIVERSAL', version: 1, sections: 9, questions: 41, required: 16 },
      { slug: 'comercio', title: 'Comércio', kind: 'SEGMENT', version: 1, sections: 7, questions: 23, required: 8 },
    ],
  },
}
const LINK = { url: `http://localhost:5173/responder#t=${'T'.repeat(43)}`, expiresAt: '2027-01-06T12:00:00.000Z' }
const preencher = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })

describe('briefings', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lista mostra empresa, cliente, segmento, data e status; enviados em destaque, com atalho para as respostas', async () => {
    simularApi({
      '/briefings': [
        { ...DETALHE, status: 'SUBMITTED', submittedAt: '2026-12-08T10:00:00.000Z', analysisState: 'NOT_ANALYZED' },
        { ...DETALHE, id: '33333333-3333-3333-3333-333333333333', companyName: 'Clínica Sol', status: 'SUBMITTED', submittedAt: '2026-12-08T09:00:00.000Z', analysisState: 'REVIEWED' },
        { ...DETALHE, id: '22222222-2222-2222-2222-222222222222', companyName: 'Loja da Bia', clientName: 'Bia', status: 'CREATED' },
      ],
    })
    abrirApp('/briefings')
    const item = (await screen.findByText('Mercadinho da Ana')).closest('li')!
    expect(within(item).getByRole('link', { name: /Mercadinho da Ana/ })).toHaveAttribute('href', `/briefings/${DETALHE.id}`)
    expect(item).toHaveTextContent('Ana Souza · Comércio · enviado em 08/12/2026')
    expect(within(item).getByText('Aguardando análise')).toBeInTheDocument()
    expect(within(screen.getByText('Clínica Sol').closest('li')!).getByText('Análise revisada')).toBeInTheDocument()
    expect(within(item).getByRole('link', { name: 'Ver respostas' })).toHaveAttribute('href', `/briefings/${DETALHE.id}/respostas`)
    const outro = screen.getByText('Loja da Bia').closest('li')!
    expect(outro).toHaveTextContent('criado em 07/12/2026')
    expect(within(outro).queryByRole('link', { name: /Ver/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Aguardando análise \(1\)/ }))
    expect(screen.queryByText('Loja da Bia')).not.toBeInTheDocument()
    expect(screen.getByText('Mercadinho da Ana')).toBeInTheDocument()
    expect(screen.queryByText('Clínica Sol')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Revisados \(1\)/ }))
    expect(screen.getByText('Clínica Sol')).toBeInTheDocument()
    expect(screen.queryByText('Mercadinho da Ana')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Expirados \(0\)/ }))
    expect(screen.getByText('Nenhum briefing nesta situação.')).toBeInTheDocument()
  })

  it('criação: valida no navegador, envia à API e mostra o link para copiar', async () => {
    const chamadas = simularApi({
      '/segments': SEGMENTOS,
      'POST /briefings': { status: 201, body: { briefing: DETALHE, publicLink: LINK } },
      [`/briefings/${DETALHE.id}`]: DETALHE,
    })
    abrirApp('/briefings/novo')
    await screen.findByRole('button', { name: 'Criar briefing' })
    fireEvent.click(screen.getByRole('button', { name: 'Criar briefing' }))
    expect(screen.getByText('informe o nome do cliente')).toBeInTheDocument()
    expect(screen.getByText('escolha um segmento')).toBeInTheDocument()
    expect(chamadas.some((c) => c.metodo === 'POST')).toBe(false)

    preencher('Nome do cliente', 'Ana Souza')
    preencher('Nome da empresa', 'Mercadinho da Ana')
    preencher('E-mail (opcional)', 'ana@mercadinho.com.br')
    fireEvent.change(screen.getByLabelText('Segmento do negócio'), { target: { value: 'comercio' } })
    expect(screen.getByRole('option', { name: 'Outros (só o questionário universal)' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Criar briefing' }))

    expect(await screen.findByLabelText('Link público')).toHaveValue(LINK.url)
    expect(screen.getByText(/não guarda o link/)).toBeInTheDocument()
    const enviado = JSON.parse(String(chamadas.find((c) => c.metodo === 'POST' && c.caminho === '/briefings')!.init.body))
    expect(enviado).toEqual({ clientName: 'Ana Souza', companyName: 'Mercadinho da Ana', segmentSlug: 'comercio', email: 'ana@mercadinho.com.br' })

    const escrever = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escrever }, configurable: true })
    fireEvent.click(screen.getByRole('button', { name: 'Copiar link' }))
    expect(escrever).toHaveBeenCalledWith(LINK.url)
    expect(await screen.findByRole('button', { name: 'Copiado!' })).toBeInTheDocument()
  })

  it('criação: erros de campo devolvidos pela API aparecem no campo', async () => {
    simularApi({
      '/segments': SEGMENTOS,
      'POST /briefings': { status: 422, body: { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details: [{ location: 'body', path: 'phone', message: 'telefone inválido (DDD + número)' }] } } },
    })
    abrirApp('/briefings/novo')
    await screen.findByRole('button', { name: 'Criar briefing' })
    preencher('Nome do cliente', 'Ana')
    preencher('Nome da empresa', 'Loja')
    preencher('Telefone (opcional)', '123')
    fireEvent.change(screen.getByLabelText('Segmento do negócio'), { target: { value: 'comercio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar briefing' }))
    expect(await screen.findByText('telefone inválido (DDD + número)')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Confira os campos destacados.')
  })

  it('detalhe: dados, situação do link e questionários; sem o link guardado, oferece gerar outro', async () => {
    simularApi({ [`/briefings/${DETALHE.id}`]: DETALHE, [`POST /briefings/${DETALHE.id}/link`]: { briefing: DETALHE, publicLink: LINK } })
    abrirApp(`/briefings/${DETALHE.id}`)
    expect(await screen.findByRole('heading', { name: 'Mercadinho da Ana' })).toBeInTheDocument()
    expect(screen.getByText('Link válido')).toBeInTheDocument()
    expect(screen.getByText('ana@mercadinho.com.br')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Comércio' })).toHaveAttribute('href', '/questionarios/comercio')
    expect(screen.queryByLabelText('Link público')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Gerar novo link' }))
    expect(await screen.findByLabelText('Link público')).toHaveValue(LINK.url)
  })

  it('briefing enviado só reabre depois de confirmar', async () => {
    const enviado = { ...DETALHE, status: 'SUBMITTED' as const, linkState: 'submitted' as const, submittedAt: '2026-12-08T10:00:00.000Z' }
    const chamadas = simularApi({ [`/briefings/${DETALHE.id}`]: enviado, [`POST /briefings/${DETALHE.id}/link`]: { briefing: { ...DETALHE, status: 'IN_PROGRESS' }, publicLink: LINK } })
    abrirApp(`/briefings/${DETALHE.id}`)
    expect(await screen.findByText(/não aceita mais respostas/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gerar novo link' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir para o cliente' }))
    expect(screen.getByText(/Reabrir permite que o cliente as altere/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir e gerar link' }))
    expect(await screen.findByLabelText('Link público')).toHaveValue(LINK.url)
    expect(JSON.parse(String(chamadas.find((c) => c.metodo === 'POST')!.init.body))).toEqual({ reopen: true })
  })
})
