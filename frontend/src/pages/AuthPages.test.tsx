import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ADMIN, abrirApp, simularApi } from '../test/app'

const preencher = (rotulo: string, valor: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } })

describe('login e proteção das páginas', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('sem sessão, qualquer página administrativa leva ao login', async () => {
    simularApi({}, { logado: false })
    const router = abrirApp('/briefings')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('senha errada mostra a mensagem da API', async () => {
    simularApi({ 'POST /auth/login': { status: 401, body: { error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' } } } }, { logado: false })
    abrirApp('/login')
    await screen.findByRole('heading', { name: 'Entrar' })
    preencher('E-mail', ADMIN.email)
    preencher('Senha', 'errada')
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.')
  })

  it('login válido volta para a página pedida; Sair encerra a sessão e volta ao login', async () => {
    const chamadas = simularApi({ 'POST /auth/login': { user: ADMIN }, '/briefings': [] }, { logado: false })
    const router = abrirApp('/briefings')
    await screen.findByRole('heading', { name: 'Entrar' })
    preencher('E-mail', ADMIN.email)
    preencher('Senha', 'senha-forte-123')
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('heading', { name: 'Briefings' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/briefings')
    expect(JSON.parse(String(chamadas.find((c) => c.caminho === '/auth/login')!.init.body))).toEqual({ email: ADMIN.email, password: 'senha-forte-123' })

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/auth/logout')).toBe(true)
  })

  it('sessão que expira no meio do uso (401) leva de volta ao login', async () => {
    simularApi({ '/briefings': { status: 401, body: { error: { code: 'UNAUTHENTICATED', message: 'Faça login para continuar.' } } } })
    const router = abrirApp('/briefings')
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
  })
})
