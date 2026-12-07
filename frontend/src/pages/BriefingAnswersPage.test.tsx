import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrirApp, simularApi } from '../test/app'
import type { AnswerItem, BriefingAnswers } from '../types/briefing'

const ID = '11111111-1111-1111-1111-111111111111'
const item = (q: Partial<AnswerItem> & Pick<AnswerItem, 'key' | 'title' | 'type'>): AnswerItem => ({
  description: null, required: false, options: null, showIf: null, shown: true, answer: null, flags: [], ...q,
})

const RESPOSTAS: BriefingAnswers = {
  briefing: {
    id: ID, clientName: 'Ana Souza', companyName: 'Mercadinho da Ana', email: 'ana@mercadinho.com.br', phone: '(11) 98765-4321',
    segment: { slug: 'comercio', name: 'Comércio' }, status: 'SUBMITTED', createdAt: '2026-12-07T12:00:00.000Z',
    startedAt: '2026-12-07T13:00:00.000Z', submittedAt: '2026-12-08T10:30:00.000Z',
  },
  snapshot: { contentHash: 'a'.repeat(64), createdAt: '2026-12-07T12:00:00.000Z', questionnaires: [] },
  sections: [
    {
      id: '0:funcionamento', part: 'UNIVERSAL', questionnaireTitle: 'Questionário universal', key: 'funcionamento', title: 'Funcionamento da empresa', description: null, shown: true,
      questions: [
        item({ key: 'geral.atendimento', title: 'Como funciona atualmente o atendimento?', type: 'LONG_TEXT', required: true, answer: 'Os clientes entram em contato pelo WhatsApp e agendam manualmente.' }),
        item({ key: 'geral.qtd', title: 'Quantas pessoas trabalham na empresa?', type: 'NUMBER', answer: 5 }),
        item({ key: 'geral.investimento', title: 'Valor previsto', type: 'CURRENCY', answer: 8500.5 }),
        item({ key: 'geral.data', title: 'Data limite', type: 'DATE', answer: '2027-03-01' }),
        item({
          key: 'geral.canais', title: 'Como os clientes chegam até vocês?', type: 'MULTIPLE_CHOICE', answer: ['presencial', 'whatsapp', 'outro'], flags: ['OTHER_SELECTED'],
          options: [{ value: 'presencial', label: 'Presencialmente' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'outro', label: 'Outro' }],
        }),
        item({ key: 'geral.regiao', title: 'Em quais regiões atua?', type: 'SHORT_TEXT', flags: ['OPTIONAL_UNANSWERED'] }),
        item({ key: 'geral.dificuldades', title: 'Quais são as maiores dificuldades?', type: 'LONG_TEXT', required: true, answer: 'Estoque.', flags: ['BRIEF_TEXT'] }),
      ],
    },
    {
      id: '1:estoque', part: 'SEGMENT', questionnaireTitle: 'Comércio', key: 'estoque', title: 'Controle de estoque', description: null, shown: true,
      questions: [
        item({ key: 'com.estoque', title: 'Sua empresa trabalha com controle de estoque?', type: 'BOOLEAN', required: true, answer: false }),
        item({ key: 'com.minimo', title: 'Precisa de estoque mínimo?', type: 'BOOLEAN', shown: false, showIf: { question: 'com.estoque', operator: 'equals', value: true } }),
      ],
    },
    {
      id: '1:fiscal', part: 'SEGMENT', questionnaireTitle: 'Comércio', key: 'fiscal', title: 'Emissão fiscal', description: null, shown: true,
      questions: [
        item({ key: 'com.fiscal', title: 'Precisa emitir documentos fiscais?', type: 'SINGLE_CHOICE', required: true, answer: 'nao_sei', flags: ['UNSURE'], options: [{ value: 'sim', label: 'Sim' }, { value: 'nao_sei', label: 'Não sei informar' }] }),
      ],
    },
  ],
  summary: { shown: 9, answered: 8, unansweredRequired: 0, unansweredOptional: 1, notShown: 1, attention: 3 },
  integrity: { consistent: true, issues: [] },
}

const resposta = (key: string) => screen.getByTestId(`resposta-${key}`)

describe('revisão das respostas', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('cabeçalho com dados do cliente, segmento, status e data de envio; abas', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: RESPOSTAS })
    abrirApp(`/briefings/${ID}/respostas`)
    expect(await screen.findByRole('heading', { name: 'Mercadinho da Ana' })).toBeInTheDocument()
    expect(screen.getByText('Ana Souza · Comércio')).toBeInTheDocument()
    expect(screen.getByText('ana@mercadinho.com.br')).toBeInTheDocument()
    expect(screen.getByText('(11) 98765-4321')).toBeInTheDocument()
    // horário no fuso de quem abre a página
    expect(screen.getByText(new Date('2026-12-08T10:30:00.000Z').toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }))).toBeInTheDocument()
    expect(screen.getByText('Respostas enviadas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Respostas' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByText('8 de 9')).toBeInTheDocument()
  })

  it('perguntas e respostas legíveis por seção: texto, número, moeda, data, sim/não e seleção', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: RESPOSTAS })
    abrirApp(`/briefings/${ID}/respostas`)
    const secao = await screen.findByRole('region', { name: 'Funcionamento da empresa' })
    expect(within(secao).getByText('Como funciona atualmente o atendimento?')).toBeInTheDocument()
    expect(within(resposta('geral.atendimento')).getByText('Os clientes entram em contato pelo WhatsApp e agendam manualmente.')).toBeInTheDocument()
    expect(resposta('geral.qtd')).toHaveTextContent('5')
    expect(resposta('geral.investimento')).toHaveTextContent('R$ 8.500,50')
    expect(resposta('geral.data')).toHaveTextContent('01/03/2027')
    expect(resposta('com.estoque')).toHaveTextContent('Não')
    expect(within(resposta('geral.canais')).getAllByRole('listitem').map((l) => l.textContent)).toEqual(['Presencialmente', 'WhatsApp', 'Outro'])
    expect(resposta('com.fiscal')).toHaveTextContent('Não sei informar')
  })

  it('sem resposta e sinais aparecem de forma discreta e objetiva', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: RESPOSTAS })
    abrirApp(`/briefings/${ID}/respostas`)
    await screen.findByRole('region', { name: 'Funcionamento da empresa' })
    expect(resposta('geral.regiao')).toHaveTextContent('Não respondida (opcional)')
    expect(resposta('geral.dificuldades')).toHaveTextContent('Resposta breve: pode valer pedir mais detalhes')
    expect(resposta('com.fiscal')).toHaveTextContent('O cliente não soube informar: confirmar')
    expect(resposta('geral.canais')).toHaveTextContent('Marcou "Outro": pode valer pedir detalhes')
    expect(resposta('geral.qtd').textContent).not.toMatch(/breve|confirmar|Obrigatória/)
  })

  it('perguntas não exibidas ficam escondidas; ao mostrar, aparecem como "Não exibida" com a regra, nunca como respondidas', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: RESPOSTAS })
    abrirApp(`/briefings/${ID}/respostas`)
    await screen.findByRole('region', { name: 'Controle de estoque' })
    expect(screen.queryByTestId('resposta-com.minimo')).not.toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Mostrar perguntas não exibidas ao cliente'))
    expect(resposta('com.minimo')).toHaveTextContent('Não exibida ao cliente')
    expect(resposta('com.minimo')).toHaveTextContent('«Sua empresa trabalha com controle de estoque?» for «Sim»')
  })

  it('filtro "Só pontos de atenção" e navegação por seções', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: RESPOSTAS })
    abrirApp(`/briefings/${ID}/respostas`)
    await screen.findByRole('region', { name: 'Funcionamento da empresa' })
    const nav = screen.getByRole('navigation', { name: 'Seções do questionário' })
    expect(within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#secao-0:funcionamento', '#secao-1:estoque', '#secao-1:fiscal'])
    expect(within(nav).getByRole('combobox')).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Só pontos de atenção'))
    expect(screen.queryByTestId('resposta-geral.qtd')).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Controle de estoque' })).not.toBeInTheDocument()
    expect(resposta('geral.dificuldades')).toBeInTheDocument()
    expect(resposta('com.fiscal')).toBeInTheDocument()
  })

  it('rascunho e inconsistências são avisados', async () => {
    simularApi({
      [`/briefings/${ID}/answers`]: {
        ...RESPOSTAS,
        briefing: { ...RESPOSTAS.briefing, status: 'IN_PROGRESS', submittedAt: null },
        integrity: { consistent: false, issues: [{ question: 'campo.removido', code: 'UNKNOWN_QUESTION', message: 'Resposta para uma pergunta que não está no questionário enviado.' }] },
      },
    })
    abrirApp(`/briefings/${ID}/respostas`)
    expect(await screen.findByText(/ainda não enviou: estas são as respostas salvas no rascunho/)).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Elas não foram alteradas.')
    expect(screen.getByRole('alert')).toHaveTextContent('campo.removido')
  })

  it('briefing inexistente mostra o erro da API', async () => {
    simularApi({ [`/briefings/${ID}/answers`]: { status: 404, body: { error: { code: 'BRIEFING_NOT_FOUND', message: 'Briefing não encontrado.' } } } })
    abrirApp(`/briefings/${ID}/respostas`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Briefing não encontrado.')
  })

  it('sem sessão, vai para o login', async () => {
    simularApi({}, { logado: false })
    const router = abrirApp(`/briefings/${ID}/respostas`)
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('detalhe enviado: atalho "Ver respostas" e espaço da análise sem botão funcional', async () => {
    const DETALHE = {
      id: ID, clientName: 'Ana Souza', companyName: 'Mercadinho da Ana', email: null, phone: null, segment: { slug: 'comercio', name: 'Comércio' },
      status: 'SUBMITTED', linkState: 'submitted', linkExpiresAt: null, createdAt: '2026-12-07T12:00:00.000Z', submittedAt: '2026-12-08T10:30:00.000Z',
      startedAt: null, answeredQuestions: 8, questionnaire: { contentHash: 'a'.repeat(64), createdAt: '2026-12-07T12:00:00.000Z', questionnaires: [] },
    }
    simularApi({ [`/briefings/${ID}`]: DETALHE })
    abrirApp(`/briefings/${ID}`)
    expect(await screen.findByRole('link', { name: 'Ver respostas' })).toHaveAttribute('href', `/briefings/${ID}/respostas`)
    const analise = screen.getByRole('heading', { name: 'Análise de requisitos' }).parentElement!
    expect(analise).toHaveTextContent('aguarda análise')
    expect(within(analise).queryByRole('button')).not.toBeInTheDocument()
  })
})
