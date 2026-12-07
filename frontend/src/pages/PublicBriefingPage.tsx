// Formulário do cliente (/responder#t=...): apresentação -> etapas -> revisão -> envio.
import { useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import { Loading } from '../components/PageState'
import { ProgressBar } from '../components/responder/ProgressBar'
import { ReviewView } from '../components/responder/ReviewView'
import { SaveIndicator } from '../components/responder/SaveIndicator'
import { DoneScreen, IntroScreen, StateScreen } from '../components/responder/Screens'
import { StepView } from '../components/responder/StepView'
import { isAnswered, useBriefingForm } from '../hooks/useBriefingForm'
import { tokenFromHash } from '../services/public-briefing.service'
import { estimateMinutes } from '../utils/answers'

type Tela = { tipo: 'intro' } | { tipo: 'etapa'; id: string; voltarParaRevisao: boolean } | { tipo: 'revisao' }

export function PublicBriefingPage() {
  const { hash } = useLocation()
  const token = useMemo(() => tokenFromHash(hash), [hash])
  const form = useBriefingForm(token)
  const [tela, setTela] = useState<Tela>({ tipo: 'intro' })
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const primeiroNome = form.data?.briefing.clientName.trim().split(/\s+/)[0] ?? ''
  const respondidas = form.steps.reduce((n, s) => n + s.questions.filter((q) => isAnswered(form.answers[q.key])).length, 0)

  let conteudo: React.ReactNode
  if (form.closed === 'submitted' && tela.tipo === 'revisao') conteudo = <DoneScreen firstName={primeiroNome} />
  else if (form.closed) conteudo = <StateScreen kind={form.closed} />
  else if (form.loadError) conteudo = <StateScreen kind={form.loadError} onRetry={form.retryLoad} />
  else if (!form.data) conteudo = <Loading />
  else if (tela.tipo === 'intro') {
    const visiveis = form.steps.reduce((n, s) => n + s.questions.length, 0)
    conteudo = (
      <IntroScreen
        firstName={primeiroNome}
        companyName={form.data.briefing.companyName}
        minutes={estimateMinutes(visiveis)}
        resuming={Object.keys(form.answers).length > 0}
        onStart={() => form.steps[0] && setTela({ tipo: 'etapa', id: form.steps[0].id, voltarParaRevisao: false })}
      />
    )
  } else if (tela.tipo === 'revisao') {
    conteudo = <ReviewView steps={form.steps} answers={form.answers} errors={form.errors} onEdit={(id) => setTela({ tipo: 'etapa', id, voltarParaRevisao: true })} />
  } else {
    const idx = Math.max(0, form.steps.findIndex((s) => s.id === tela.id))
    const etapa = form.steps[idx]!
    const parte = etapa.part === 'UNIVERSAL' ? 'Sobre a sua empresa' : `Sobre o seu negócio · ${form.data.briefing.segment}`
    conteudo = (
      <>
        <ProgressBar current={idx + 1} total={form.steps.length} answered={respondidas} />
        <div className="mt-4">
          <StepView step={etapa} partTitle={parte} answers={form.answers} errors={form.errors} onChange={form.setAnswer} />
        </div>
      </>
    )
  }

  async function continuar() {
    if (tela.tipo !== 'etapa') return
    const idx = Math.max(0, form.steps.findIndex((s) => s.id === tela.id))
    const etapa = form.steps[idx]!
    setOcupado(true)
    setAviso(null)
    const { result, steps } = await form.validateStep(etapa.questions.map((q) => q.key))
    setOcupado(false)
    if (result === 'offline') return setAviso('Não conseguimos verificar suas respostas agora. Confira sua conexão e tente de novo.')
    if (result === 'invalid') {
      setAviso('Algumas respostas precisam de atenção.')
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"] input, [aria-invalid="true"]')?.focus())
      return
    }
    void form.saveNow() // salva também ao avançar
    // As respostas desta etapa podem ter aberto perguntas em etapas seguintes: usa as etapas recalculadas.
    const proxima = steps[steps.findIndex((s) => s.id === etapa.id) + 1]
    setTela(tela.voltarParaRevisao || !proxima ? { tipo: 'revisao' } : { tipo: 'etapa', id: proxima.id, voltarParaRevisao: false })
  }

  function voltar() {
    setAviso(null)
    if (tela.tipo === 'revisao') {
      const ultima = form.steps.at(-1)
      if (ultima) setTela({ tipo: 'etapa', id: ultima.id, voltarParaRevisao: false })
      return
    }
    if (tela.tipo !== 'etapa') return
    const idx = form.steps.findIndex((s) => s.id === tela.id)
    const anterior = form.steps[idx - 1]
    setTela(anterior ? { tipo: 'etapa', id: anterior.id, voltarParaRevisao: false } : { tipo: 'intro' })
  }

  async function enviar() {
    setOcupado(true)
    setAviso(null)
    const r = await form.submit()
    setOcupado(false)
    if (r.ok) return
    if (r.reason === 'invalid') {
      const etapa = form.steps.find((s) => s.questions.some((q) => r.keys.includes(q.key)))
      setAviso('Algumas respostas precisam de atenção antes do envio.')
      if (etapa) setTela({ tipo: 'etapa', id: etapa.id, voltarParaRevisao: true })
      return
    }
    setAviso(
      r.reason === 'network'
        ? 'Sem conexão: suas respostas não foram enviadas. Confira a internet e tente de novo; nada foi perdido.'
        : 'Não conseguimos enviar agora. Tente de novo em alguns instantes; suas respostas continuam salvas.',
    )
  }

  const emFormulario = !form.closed && form.data && (tela.tipo === 'etapa' || tela.tipo === 'revisao')

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <p className="text-sm font-medium text-slate-700">{form.data?.briefing.companyName ?? 'Briefing'}</p>
          {emFormulario && <SaveIndicator save={form.save} />}
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 pb-32 sm:py-10">
        {aviso && emFormulario && <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">{aviso}</p>}
        {conteudo}
      </main>

      {emFormulario && (
        <nav aria-label="Navegação do questionário" className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
            <button type="button" onClick={voltar} disabled={ocupado} className="min-h-12 rounded-xl px-4 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50">
              Voltar
            </button>
            {tela.tipo === 'revisao' ? (
              <button type="button" onClick={enviar} disabled={ocupado} className="min-h-12 rounded-xl bg-emerald-700 px-6 font-medium text-white hover:bg-emerald-800 disabled:opacity-50">
                {ocupado ? 'Enviando...' : 'Enviar respostas'}
              </button>
            ) : (
              <button type="button" onClick={continuar} disabled={ocupado} className="min-h-12 rounded-xl bg-slate-900 px-6 font-medium text-white hover:bg-slate-700 disabled:opacity-50">
                {ocupado ? 'Verificando...' : tela.tipo === 'etapa' && tela.voltarParaRevisao ? 'Voltar à revisão' : 'Continuar'}
              </button>
            )}
          </div>
        </nav>
      )}

      <footer className="pb-24 text-center text-xs text-slate-400">Feito em Código</footer>
    </div>
  )
}
