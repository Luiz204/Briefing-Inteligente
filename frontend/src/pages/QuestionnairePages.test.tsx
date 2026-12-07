import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { abrirApp, simularApi } from '../test/app'
import { COMERCIO, SEGMENTOS, UNIVERSAL } from '../test/fixtures'

const api = (rotas: Record<string, unknown>) => simularApi(rotas)
const abrir = abrirApp
const resumo = (q: typeof UNIVERSAL) => ({ ...q, sections: undefined })

describe('lista de questionários', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('mostra o universal e os segmentos, com e sem módulo', async () => {
    api({ '/questionnaires': [resumo(UNIVERSAL), resumo(COMERCIO)], '/segments': SEGMENTOS })
    abrir('/questionarios')
    expect(await screen.findByRole('heading', { name: 'Questionário universal' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Comércio' })).toBeInTheDocument()
    expect(screen.getByText(/Sem módulo específico/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver módulo' })).toHaveAttribute('href', '/questionarios/comercio')
  })
})

describe('detalhe do questionário', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('mostra tipo, obrigatoriedade, opções e regras (inclusive as que usam o universal)', async () => {
    api({ '/questionnaires/comercio': COMERCIO, '/questionnaires/universal': UNIVERSAL })
    abrir('/questionarios/comercio')
    const tipoDoc = await screen.findByTestId('pergunta-comercio.tipo_doc')
    expect(within(tipoDoc).getByText('Seleção múltipla')).toBeInTheDocument()
    expect(within(tipoDoc).getByText('Obrigatória')).toBeInTheDocument()
    expect(within(tipoDoc).getByText('NF-e')).toBeInTheDocument()
    expect(within(tipoDoc).getByText(/Exibida quando/).parentElement).toHaveTextContent('«Sua empresa precisa emitir documentos fiscais?» for «Sim»')
    const sistema = screen.getByTestId('pergunta-comercio.sistema')
    expect(within(sistema).getByText('Opcional')).toBeInTheDocument()
    expect(sistema).toHaveTextContent('«O que usam hoje?» incluir «Um sistema contratado»')
  })

  it('filtra obrigatórias e condicionais', async () => {
    api({ '/questionnaires/comercio': COMERCIO, '/questionnaires/universal': UNIVERSAL })
    abrir('/questionarios/comercio')
    await screen.findByTestId('pergunta-comercio.emite')
    fireEvent.click(screen.getByRole('button', { name: 'Obrigatórias' }))
    expect(screen.getByTestId('pergunta-comercio.emite')).toBeInTheDocument()
    expect(screen.queryByTestId('pergunta-comercio.sistema')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Condicionais' }))
    expect(screen.queryByTestId('pergunta-comercio.emite')).not.toBeInTheDocument()
    expect(screen.getAllByText(/Exibida quando/)).toHaveLength(3)
  })

  it('mostra o erro da API para questionário inexistente', async () => {
    api({ '/questionnaires/padaria': { status: 404, body: { error: { code: 'QUESTIONNAIRE_NOT_FOUND', message: 'Questionário não encontrado: padaria' } } } })
    abrir('/questionarios/padaria')
    expect(await screen.findByRole('alert')).toHaveTextContent('Questionário não encontrado')
  })
})
