import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { abrirApp, simularApi } from '../test/app'
import type { AnalysisDetail, AnalysisSummary } from '../types/analysis'
import { ANALYSIS_POLL } from '../utils/analysis'

const ID = '11111111-1111-1111-1111-111111111111'
const A1 = '22222222-2222-2222-2222-222222222222'
const BRIEFING = {
  id: ID, clientName: 'Ana Souza', companyName: 'Mercadinho da Ana', email: null, phone: null,
  segment: { slug: 'comercio', name: 'Comércio' }, status: 'SUBMITTED', linkState: 'submitted', linkExpiresAt: null,
  createdAt: '2026-12-07T12:00:00.000Z', submittedAt: '2026-12-08T10:30:00.000Z', startedAt: null, answeredQuestions: 8,
  questionnaire: { contentHash: 'a'.repeat(64), createdAt: '2026-12-07T12:00:00.000Z', questionnaires: [] },
}
const resumo = (s: Partial<AnalysisSummary> = {}): AnalysisSummary => ({
  id: A1, version: 1, status: 'COMPLETED', state: 'COMPLETED', provider: 'anthropic', model: 'claude-opus-5-5',
  startedAt: '2026-12-08T11:00:00.000Z', completedAt: '2026-12-08T11:02:00.000Z', reviewedAt: null, errorCode: null, errorMessage: null, ...s,
})
const st = (text: string, classification: 'CONFIRMED' | 'INFERRED' = 'CONFIRMED') => ({ text, classification, sources: [{ questionKey: 'geral.dificuldades', excerpt: 'Estoque no caderno' }] })
const DETALHE: AnalysisDetail = {
  ...resumo(),
  result: {
    executiveSummary: { companyName: 'Mercadinho da Ana', segment: 'Comércio', businessDescription: st('Mercado de bairro.'), mainObjective: st('Controlar o estoque.'), mainProblems: [st('Estoque no caderno.')], expectedOutcome: st('Menos perdas.', 'INFERRED') },
    diagnosis: { currentOperation: [], manualProcesses: [st('Estoque manual.')], reportedDifficulties: [], automationOpportunities: [], priorityNeeds: [] },
    functionalRequirements: [
      { id: 'RF-001', name: 'Controle de estoque', description: 'Registrar entradas e saídas.', rationale: 'Relatado pelo cliente.', classification: 'CONFIRMED', sources: [{ questionKey: 'geral.dificuldades', excerpt: 'Estoque no caderno' }], priority: 'HIGH', priorityRationale: 'Objetivo principal.' },
      { id: 'RF-002', name: 'Cadastro de clientes', description: 'Cadastrar clientes.', rationale: 'Pode ajudar.', classification: 'SUGGESTED', sources: [], priority: 'LOW', priorityRationale: 'Não pedido.' },
    ],
    nonFunctionalRequirements: [], businessRules: [], integrations: [], modules: [], risks: [], pendingItems: [], followUpQuestions: [],
  },
  review: { items: {} },
  validationWarnings: [],
  sourceTitles: { 'geral.dificuldades': 'Quais são as maiores dificuldades?' },
}
const BASE = `/briefings/${ID}`

describe('aba análise de requisitos', () => {
  beforeEach(() => { ANALYSIS_POLL.ms = 20 })
  afterEach(() => vi.unstubAllGlobals())

  it('sem análise: inicia, mostra o andamento e, ao concluir, o resultado por categoria', async () => {
    let estado: 'NOT_ANALYZED' | 'PROCESSING' | 'COMPLETED' = 'NOT_ANALYZED'
    let consultas = 0
    const chamadas = simularApi({
      [BASE]: BRIEFING,
      [`${BASE}/corrections`]: [],
      [`${BASE}/analyses`]: () => {
        if (estado === 'PROCESSING' && ++consultas > 1) estado = 'COMPLETED'
        return estado === 'NOT_ANALYZED' ? { state: estado, analyses: [] } : { state: estado, analyses: [resumo(estado === 'PROCESSING' ? { status: 'PROCESSING', state: 'PROCESSING', completedAt: null } : {})] }
      },
      [`POST ${BASE}/analyses`]: () => { estado = 'PROCESSING'; return { status: 202, body: resumo({ status: 'PROCESSING', state: 'PROCESSING' }) } },
      [`${BASE}/analyses/${A1}`]: DETALHE,
    })
    abrirApp(`${BASE}/analise`)
    fireEvent.click(await screen.findByRole('button', { name: 'Iniciar análise' }))
    expect(await screen.findByText(/Analisando as respostas \(versão 1\)/)).toBeInTheDocument()
    expect(await screen.findByText('Análise concluída. Revise os itens antes de usá-los.')).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'POST' && c.caminho === `${BASE}/analyses`)).toHaveLength(1)

    // Resumo com classificação e origem.
    expect(await screen.findByText('Controlar o estoque.')).toBeInTheDocument()
    expect(screen.getAllByText('Quais são as maiores dificuldades?').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Inferido').length).toBeGreaterThan(0)
    // Requisitos funcionais: badges de classificação e prioridade.
    fireEvent.click(screen.getByRole('button', { name: /Requisitos funcionais \(2\)/ }))
    const rf2 = screen.getByRole('article', { name: /RF-002/ })
    expect(within(rf2).getByText('Sugestão da IA')).toBeInTheDocument()
    expect(within(rf2).getByText('Prioridade baixa')).toBeInTheDocument()
    expect(within(rf2).getByText(/Sem resposta do cliente que sustente/)).toBeInTheDocument()
  })

  it('falha: mostra a mensagem e permite tentar de novo', async () => {
    const chamadas = simularApi({
      [BASE]: BRIEFING,
      [`${BASE}/corrections`]: [],
      [`${BASE}/analyses`]: { state: 'FAILED', analyses: [resumo({ status: 'FAILED', state: 'FAILED', errorCode: 'TIMEOUT', errorMessage: 'A IA demorou demais para responder. Tente de novo.' })] },
      [`POST ${BASE}/analyses`]: { status: 202, body: resumo({ version: 2, status: 'PROCESSING', state: 'PROCESSING' }) },
    })
    abrirApp(`${BASE}/analise`)
    expect(await screen.findByText('A IA demorou demais para responder. Tente de novo.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === `${BASE}/analyses`)).toBe(true))
  })

  it('revisão: aprovar, editar e concluir enviam à API; revisada fica só leitura', async () => {
    let revisada = false
    const chamadas = simularApi({
      [BASE]: BRIEFING,
      [`${BASE}/corrections`]: [],
      [`${BASE}/analyses`]: () => ({ state: revisada ? 'REVIEWED' : 'COMPLETED', analyses: [resumo(revisada ? { state: 'REVIEWED', reviewedAt: '2026-12-08T12:00:00.000Z' } : {})] }),
      [`${BASE}/analyses/${A1}`]: () => ({ ...DETALHE, ...(revisada ? { state: 'REVIEWED', reviewedAt: '2026-12-08T12:00:00.000Z' } : {}) }),
      [`PATCH ${BASE}/analyses/${A1}/items/RF-001`]: (init: RequestInit) => {
        const b = JSON.parse(String(init.body))
        return { itemId: 'RF-001', review: { decision: b.decision ?? 'APPROVED', edits: b.edits ?? {}, updatedAt: '2026-12-08T11:30:00.000Z' } }
      },
      [`PUT ${BASE}/analyses/${A1}/review`]: () => { revisada = true; return resumo({ state: 'REVIEWED', reviewedAt: '2026-12-08T12:00:00.000Z' }) },
    })
    abrirApp(`${BASE}/analise`)
    fireEvent.click(await screen.findByRole('button', { name: /Requisitos funcionais/ }))
    const rf1 = () => screen.getByRole('article', { name: /RF-001/ })
    fireEvent.click(within(rf1()).getByRole('button', { name: 'Aprovar' }))
    expect(await within(rf1()).findByText('Aprovado')).toBeInTheDocument()

    fireEvent.click(within(rf1()).getByRole('button', { name: 'Editar' }))
    fireEvent.change(within(rf1()).getByLabelText('Descrição'), { target: { value: 'Registrar entradas, saídas e perdas.' } })
    fireEvent.click(within(rf1()).getByRole('button', { name: 'Salvar edição' }))
    expect(await within(rf1()).findByText('Registrar entradas, saídas e perdas.')).toBeInTheDocument()
    expect(within(rf1()).getByText('Editado')).toBeInTheDocument()
    const patches = chamadas.filter((c) => c.metodo === 'PATCH').map((c) => JSON.parse(String(c.init.body)))
    expect(patches).toEqual([{ decision: 'APPROVED' }, { edits: { description: 'Registrar entradas, saídas e perdas.' } }])

    fireEvent.click(screen.getByRole('button', { name: 'Concluir revisão' }))
    expect(await screen.findByRole('button', { name: 'Reabrir revisão' })).toBeInTheDocument()
    await waitFor(() => expect(within(rf1()).queryByRole('button', { name: 'Aprovar' })).not.toBeInTheDocument())
  })

  it('briefing não enviado: sem botão de análise', async () => {
    simularApi({ [BASE]: { ...BRIEFING, status: 'IN_PROGRESS' }, [`${BASE}/corrections`]: [], [`${BASE}/analyses`]: { state: 'NOT_ANALYZED', analyses: [] } })
    abrirApp(`${BASE}/analise`)
    expect(await screen.findByText('A análise fica disponível depois que o cliente enviar as respostas.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Iniciar análise' })).not.toBeInTheDocument()
  })

  it('correções: registra à parte e lista', async () => {
    const chamadas = simularApi({
      [BASE]: BRIEFING,
      [`${BASE}/corrections`]: [],
      [`${BASE}/analyses`]: { state: 'NOT_ANALYZED', analyses: [] },
      [`POST ${BASE}/corrections`]: { status: 201, body: { id: 'c1', questionKey: null, text: 'Serão 4 usuários.', createdAt: '2026-12-08T12:00:00.000Z', createdBy: 'Luiz', sourceKey: 'correcao.1' } },
    })
    abrirApp(`${BASE}/analise`)
    fireEvent.change(await screen.findByLabelText('Correção'), { target: { value: 'Serão 4 usuários.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Registrar correção' }))
    expect(await screen.findByText('Serão 4 usuários.', { selector: 'p' })).toBeInTheDocument()
    expect(JSON.parse(String(chamadas.find((c) => c.metodo === 'POST')!.init.body))).toEqual({ text: 'Serão 4 usuários.' })
  })
})
