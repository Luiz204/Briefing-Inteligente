// Formulário do cliente: carregamento, token, tipos de pergunta, regras (vindas da API), validação, navegação,
// progresso, salvamento automático, recuperação, revisão, envio e estados especiais.
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FORM_TIMING } from '../hooks/useBriefingForm'
import { tokenFromHash } from '../services/public-briefing.service'
import { abrirApp, simularApi, type RotasApi } from '../test/app'
import { avaliarFalso, briefingPublico, TOKEN } from '../test/briefing-fixture'

const original = { ...FORM_TIMING }
beforeEach(() => Object.assign(FORM_TIMING, { autosaveMs: 30, evaluateMs: 5, retryMs: 80 }))
afterEach(() => {
  Object.assign(FORM_TIMING, original)
  vi.unstubAllGlobals()
})

const corpo = (init: RequestInit) => JSON.parse(String(init.body)) as { answers: Record<string, unknown> }

/** API pública simulada: abrir, avaliar (dublê do motor), rascunho e envio. */
function api(extra: RotasApi = {}, respostasSalvas: Record<string, unknown> = {}) {
  return simularApi(
    {
      '/public/briefing': briefingPublico(respostasSalvas),
      'POST /public/briefing/evaluate': (init: RequestInit) => avaliarFalso(corpo(init).answers),
      'PUT /public/briefing/draft': (init: RequestInit) => ({
        status: 'IN_PROGRESS', savedAt: '2026-12-07T15:30:00.000Z', savedAnswers: Object.keys(corpo(init).answers).length,
        ...avaliarFalso(corpo(init).answers), errors: [],
      }),
      'POST /public/briefing/submit': (init: RequestInit) => {
        const erros = avaliarFalso(corpo(init).answers).errors
        return erros.length
          ? { status: 422, body: { error: { code: 'INVALID_ANSWERS', message: 'Algumas respostas não são válidas.', details: erros } } }
          : { status: 'SUBMITTED', submittedAt: '2026-12-07T15:40:00.000Z' }
      },
      ...extra,
    },
    { logado: false },
  )
}

const abrir = () => abrirApp(`/responder#t=${TOKEN}`)
const digitar = (rotulo: string | RegExp, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })
const continuar = () => fireEvent.click(screen.getByRole('button', { name: /^(Continuar|Voltar à revisão)$/ }))
const etapa = (titulo: string) => screen.findByRole('heading', { level: 1, name: titulo })

async function preencherEtapa1() {
  await etapa('Identificação do negócio')
  digitar('Qual é o nome do seu negócio?', 'Mercadinho')
  digitar('E-mail para contato', 'ana@mercadinho.com.br')
}

async function comecar() {
  fireEvent.click(await screen.findByRole('button', { name: 'Começar' }))
}

describe('carregamento e token', () => {
  it('lê o token do fragmento da URL', () => {
    expect(tokenFromHash(`#t=${TOKEN}`)).toBe(TOKEN)
    expect(tokenFromHash('#t=curto')).toBeNull()
    expect(tokenFromHash('')).toBeNull()
  })

  it('abre sem login, envia o token só no cabeçalho e mostra a apresentação personalizada', async () => {
    const chamadas = api()
    abrir()
    expect(await screen.findByRole('heading', { name: 'Olá, Ana!' })).toBeInTheDocument()
    expect(screen.getAllByText('Mercadinho da Ana').length).toBeGreaterThan(0)
    expect(screen.getByText(/Não existem respostas certas ou erradas/)).toBeInTheDocument()
    expect(screen.getByText('Tempo estimado: cerca de 5 minutos.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Começar' })).toBeInTheDocument()
    const req = chamadas.find((c) => c.caminho === '/public/briefing')!
    expect((req.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
    expect(chamadas.every((c) => !c.caminho.includes(TOKEN))).toBe(true)
    expect(screen.queryByText(/ana@|Comércio · /)).not.toBeInTheDocument()
  })
})

describe('tipos de pergunta', () => {
  it('renderiza cada tipo com o controle adequado, título, descrição e obrigatoriedade', async () => {
    api()
    abrir()
    await comecar()
    await etapa('Identificação do negócio')
    expect(screen.getByLabelText('Qual é o nome do seu negócio?')).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText(/O que a sua empresa faz\?/).tagName).toBe('TEXTAREA')
    expect(screen.getByText('Conte em poucas palavras.')).toBeInTheDocument()
    expect(screen.getByLabelText('E-mail para contato')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText(/Telefone/)).toHaveAttribute('type', 'tel')
    expect(screen.getAllByText('(opcional)')).toHaveLength(2) // descrição e telefone

    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    expect(screen.getByLabelText(/Quantas pessoas trabalham/)).toHaveAttribute('inputmode', 'numeric')
    expect(screen.getByLabelText(/Valor previsto/)).toHaveAttribute('inputmode', 'decimal')
    expect(screen.getByText('R$')).toBeInTheDocument()
    expect(screen.getByLabelText(/Data limite/)).toHaveAttribute('type', 'date')
    expect(screen.getByRole('checkbox', { name: 'Presencialmente' })).toBeInTheDocument()

    continuar()
    await etapa('Controle de estoque')
    expect(screen.getByRole('radio', { name: 'Sim' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Não' })).toBeInTheDocument()
  })
})

describe('validação e navegação', () => {
  it('não avança com obrigatória vazia ou valor inválido; mostra a mensagem junto ao campo', async () => {
    api()
    abrir()
    await comecar()
    await etapa('Identificação do negócio')
    continuar()
    expect(await screen.findAllByText('Esta pergunta precisa de uma resposta.')).toHaveLength(2)
    expect(screen.getByRole('alert')).toHaveTextContent('Algumas respostas precisam de atenção.')
    expect(screen.getByLabelText('Qual é o nome do seu negócio?')).toHaveAttribute('aria-invalid', 'true')
    digitar('Qual é o nome do seu negócio?', 'Mercadinho')
    digitar('E-mail para contato', 'ana@')
    continuar()
    expect(await screen.findByText('E-mail inválido.')).toBeInTheDocument()
    expect(screen.getByText('Etapa 1 de 4')).toBeInTheDocument()
    digitar('E-mail para contato', 'ana@mercadinho.com.br')
    continuar()
    expect(await etapa('Funcionamento da empresa')).toBeInTheDocument()
    expect(screen.getByText('Etapa 2 de 4')).toBeInTheDocument()
  })

  it('voltar mantém as respostas; progresso conta respostas das perguntas visíveis', async () => {
    api()
    abrir()
    await comecar()
    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    expect(screen.getByText('2 respostas até aqui')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    await etapa('Identificação do negócio')
    expect(screen.getByLabelText('Qual é o nome do seu negócio?')).toHaveValue('Mercadinho')
  })
})

describe('perguntas condicionais (visibilidade vinda da API)', () => {
  it('"Sim" mostra as perguntas de estoque; "Não" as esconde e descarta a resposta', async () => {
    const chamadas = api()
    abrir()
    await comecar()
    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    continuar()
    await etapa('Controle de estoque')
    expect(screen.queryByText('Como as mercadorias entram e saem?')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    expect(await screen.findByText('Como as mercadorias entram e saem?')).toBeInTheDocument()
    expect(chamadas.some((c) => c.caminho === '/public/briefing/evaluate')).toBe(true)
    fireEvent.click(within(screen.getByText('Precisa de estoque mínimo?').closest('fieldset')!).getByRole('radio', { name: 'Sim' }))

    fireEvent.click(within(screen.getByText('Sua empresa trabalha com controle de estoque?').closest('fieldset')!).getByRole('radio', { name: 'Não' }))
    await waitFor(() => expect(screen.queryByText('Como as mercadorias entram e saem?')).not.toBeInTheDocument())
    // o próximo rascunho já não leva a resposta da pergunta escondida
    await waitFor(() => {
      const ultimo = chamadas.filter((c) => c.metodo === 'PUT').at(-1)
      expect(ultimo && corpo(ultimo.init).answers).toMatchObject({ 'com.estoque': false })
      expect(ultimo && corpo(ultimo.init).answers).not.toHaveProperty('com.minimo')
    })
  })

  it('obrigatória condicional só é cobrada quando aparece', async () => {
    api()
    abrir()
    await comecar()
    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    continuar()
    await etapa('Controle de estoque')
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    await screen.findByText('Como as mercadorias entram e saem?')
    continuar()
    expect(await screen.findByText('Esta pergunta precisa de uma resposta.')).toBeInTheDocument()
    fireEvent.click(within(screen.getByText('Sua empresa trabalha com controle de estoque?').closest('fieldset')!).getByRole('radio', { name: 'Não' }))
    await waitFor(() => expect(screen.queryByText('Como as mercadorias entram e saem?')).not.toBeInTheDocument())
    continuar()
    expect(await etapa('Emissão fiscal')).toBeInTheDocument()
  })

  it('uma resposta pode abrir uma etapa nova mais adiante, e o progresso se ajusta', async () => {
    api()
    abrir()
    await comecar()
    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    expect(screen.getByText('Etapa 2 de 4')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Presencialmente' }))
    await waitFor(() => expect(screen.getByText('Etapa 2 de 5')).toBeInTheDocument())
    continuar()
    await etapa('Controle de estoque')
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))
    continuar()
    expect(await etapa('Atendimento na loja')).toBeInTheDocument()
    expect(screen.getByText('Etapa 4 de 5')).toBeInTheDocument()
  })
})

describe('salvamento automático e recuperação', () => {
  it('salva com debounce (uma requisição para várias teclas), com o token no cabeçalho, e mostra "Salvo"', async () => {
    const chamadas = api()
    abrir()
    await comecar()
    await etapa('Identificação do negócio')
    for (const t of ['M', 'Me', 'Mer', 'Merc']) digitar('Qual é o nome do seu negócio?', t)
    expect(screen.getByRole('status', { name: '' })).toBeDefined()
    expect(await screen.findByText(/Salvo às/)).toBeInTheDocument()
    const puts = chamadas.filter((c) => c.metodo === 'PUT' && c.caminho === '/public/briefing/draft')
    expect(puts).toHaveLength(1)
    expect(corpo(puts[0]!.init).answers).toEqual({ 'geral.nome': 'Merc' })
    expect((puts[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
  })

  it('falha de conexão: avisa, mantém o que foi digitado e tenta de novo depois', async () => {
    let falhar = true
    const chamadas = api({
      'PUT /public/briefing/draft': (init: RequestInit) => {
        if (falhar) throw new TypeError('Failed to fetch')
        return { status: 'IN_PROGRESS', savedAt: '2026-12-07T15:30:00.000Z', savedAnswers: 1, ...avaliarFalso(corpo(init).answers), errors: [] }
      },
    })
    abrir()
    await comecar()
    await etapa('Identificação do negócio')
    digitar('Qual é o nome do seu negócio?', 'Mercadinho')
    expect(await screen.findByText(/Sem conexão\. Suas respostas continuam aqui/)).toBeInTheDocument()
    expect(screen.getByLabelText('Qual é o nome do seu negócio?')).toHaveValue('Mercadinho')
    falhar = false
    expect(await screen.findByText(/Salvo às/, {}, { timeout: 2000 })).toBeInTheDocument()
    expect(chamadas.filter((c) => c.metodo === 'PUT').length).toBeGreaterThanOrEqual(2)
  })

  it('ao voltar ao link, recupera o rascunho salvo', async () => {
    api({}, { 'geral.nome': 'Mercadinho', 'geral.email': 'ana@mercadinho.com.br', 'geral.canais': ['presencial'] })
    abrir()
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar de onde parei' }))
    await etapa('Identificação do negócio')
    expect(screen.getByLabelText('Qual é o nome do seu negócio?')).toHaveValue('Mercadinho')
    expect(screen.getByText('Etapa 1 de 5')).toBeInTheDocument() // a etapa aberta por "presencial" já conta
  })
})

describe('revisão e envio', () => {
  async function irParaRevisao() {
    await comecar()
    await preencherEtapa1()
    continuar()
    await etapa('Funcionamento da empresa')
    digitar(/Valor previsto/, '1.500,50')
    continuar()
    await etapa('Controle de estoque')
    fireEvent.click(screen.getByRole('radio', { name: 'Não' }))
    continuar()
    await etapa('Emissão fiscal')
    fireEvent.click(screen.getByRole('radio', { name: 'Sim' }))
    continuar()
    await screen.findByRole('heading', { name: 'Revise suas respostas' })
  }

  it('revisão organizada por etapa, com respostas formatadas e "Editar" que volta e retorna à revisão', async () => {
    api()
    abrir()
    await irParaRevisao()
    const funcionamento = screen.getByRole('region', { name: 'Funcionamento da empresa' })
    expect(within(funcionamento).getByText('R$ 1.500,50')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Controle de estoque' })).getByText('Não')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Identificação do negócio' })).getAllByText('Sem resposta')).toHaveLength(2)
    fireEvent.click(within(screen.getByRole('region', { name: 'Identificação do negócio' })).getByRole('button', { name: 'Editar' }))
    await etapa('Identificação do negócio')
    digitar('Qual é o nome do seu negócio?', 'Mercadinho da Ana')
    continuar()
    expect(await screen.findByRole('heading', { name: 'Revise suas respostas' })).toBeInTheDocument()
    expect(screen.getByText('Mercadinho da Ana', { selector: 'dd' })).toBeInTheDocument()
  })

  it('envio: manda as respostas ao backend e mostra a conclusão', async () => {
    const chamadas = api()
    abrir()
    await irParaRevisao()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respostas' }))
    expect(await screen.findByRole('heading', { name: 'Obrigado, Ana!' })).toBeInTheDocument()
    expect(screen.getByText(/Recebemos seu briefing/)).toBeInTheDocument()
    const envio = chamadas.find((c) => c.caminho === '/public/briefing/submit')!
    expect(corpo(envio.init).answers).toMatchObject({ 'geral.nome': 'Mercadinho', 'geral.investimento': 1500.5, 'com.estoque': false, 'com.fiscal': 'sim' })
    expect(screen.queryByRole('button', { name: /Enviar|Continuar/ })).not.toBeInTheDocument()
  })

  it('erro de validação no envio leva à etapa com problema; erro de conexão mantém a revisão', async () => {
    const chamadas = api({
      'POST /public/briefing/submit': { status: 422, body: { error: { code: 'INVALID_ANSWERS', message: 'x', details: [{ question: 'geral.email', code: 'INVALID_VALUE', message: 'e-mail inválido' }] } } },
    })
    abrir()
    await irParaRevisao()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respostas' }))
    expect(await etapa('Identificação do negócio')).toBeInTheDocument()
    expect(screen.getByText('E-mail inválido.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('precisam de atenção antes do envio')
    expect(chamadas.some((c) => c.caminho === '/public/briefing/submit')).toBe(true)
  })

  it('sem conexão no envio: avisa e não perde nada', async () => {
    api({ 'POST /public/briefing/submit': () => { throw new TypeError('Failed to fetch') } })
    abrir()
    await irParaRevisao()
    fireEvent.click(screen.getByRole('button', { name: 'Enviar respostas' }))
    expect(await screen.findByText(/suas respostas não foram enviadas/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Revise suas respostas' })).toBeInTheDocument()
  })
})

describe('estados especiais', () => {
  it.each([
    [404, 'LINK_NOT_FOUND', 'Link inválido'],
    [410, 'LINK_EXPIRED', 'Este link expirou'],
    [409, 'BRIEFING_SUBMITTED', 'Questionário já enviado'],
    [500, 'INTERNAL_ERROR', 'Algo deu errado'],
  ])('ao abrir, status %i mostra "%s"', async (status, code, titulo) => {
    simularApi({ '/public/briefing': { status, body: { error: { code, message: 'detalhe técnico interno' } } } }, { logado: false })
    abrir()
    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent(titulo)
    expect(alerta).not.toHaveTextContent('detalhe técnico interno')
  })

  it('sem conexão ao abrir: oferece tentar de novo', async () => {
    let falhar = true
    simularApi({ '/public/briefing': () => { if (falhar) throw new TypeError('Failed to fetch'); return briefingPublico() } }, { logado: false })
    abrir()
    expect(await screen.findByRole('heading', { name: 'Sem conexão' })).toBeInTheDocument()
    falhar = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('heading', { name: 'Olá, Ana!' })).toBeInTheDocument()
  })

  it('sem token na URL: link inválido, sem chamar a API', async () => {
    const chamadas = simularApi({}, { logado: false })
    abrirApp('/responder')
    expect(await screen.findByRole('alert')).toHaveTextContent('Link inválido')
    expect(chamadas.some((c) => c.caminho.startsWith('/public'))).toBe(false)
  })

  it('se o briefing for enviado ou expirar durante o preenchimento, o formulário é encerrado', async () => {
    api({ 'PUT /public/briefing/draft': { status: 410, body: { error: { code: 'LINK_EXPIRED', message: 'x' } } } })
    abrir()
    await comecar()
    await etapa('Identificação do negócio')
    digitar('Qual é o nome do seu negócio?', 'Mercadinho')
    expect(await screen.findByRole('heading', { name: 'Este link expirou' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Qual é o nome do seu negócio?')).not.toBeInTheDocument()
  })
})
