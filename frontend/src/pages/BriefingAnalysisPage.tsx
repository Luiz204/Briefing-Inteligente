// Aba "Análise de requisitos": iniciar a análise por IA, acompanhar, consultar versões e revisar.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { CorrectionsPanel } from '../components/analysis/CorrectionsPanel'
import { StatementList } from '../components/analysis/Origin'
import { ReviewItemCard, type AnyItem } from '../components/analysis/ReviewItemCard'
import { Badge } from '../components/Badge'
import { BriefingTabs } from '../components/BriefingTabs'
import { ErrorMessage, Loading } from '../components/PageState'
import { ApiError } from '../services/api'
import * as api from '../services/analysis.service'
import { fetchBriefing } from '../services/briefing.service'
import type { AnalysisDetail, AnalysisState, AnalysisSummary, Correction } from '../types/analysis'
import type { BriefingDetail } from '../types/briefing'
import { ANALYSIS_POLL, ANALYSIS_STATE, CLASSIFICATION } from '../utils/analysis'
import { formatDate, STATUS_LABELS, STATUS_TONES } from '../utils/briefing'


const GRUPOS = [
  { chave: 'resumo', rotulo: 'Resumo' },
  { chave: 'diagnostico', rotulo: 'Diagnóstico' },
  { chave: 'functionalRequirements', rotulo: 'Requisitos funcionais' },
  { chave: 'nonFunctionalRequirements', rotulo: 'Requisitos não funcionais' },
  { chave: 'businessRules', rotulo: 'Regras de negócio' },
  { chave: 'integrations', rotulo: 'Integrações' },
  { chave: 'modules', rotulo: 'Módulos sugeridos' },
  { chave: 'risks', rotulo: 'Riscos e dependências' },
  { chave: 'pendingItems', rotulo: 'Pendências' },
  { chave: 'followUpQuestions', rotulo: 'Perguntas ao cliente' },
] as const
type Grupo = (typeof GRUPOS)[number]['chave']

export function BriefingAnalysisPage() {
  const { id = '' } = useParams()
  const [briefing, setBriefing] = useState<BriefingDetail | null>(null)
  const [estado, setEstado] = useState<AnalysisState | null>(null)
  const [versoes, setVersoes] = useState<AnalysisSummary[]>([])
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const [detalhe, setDetalhe] = useState<AnalysisDetail | null>(null)
  const [correcoes, setCorrecoes] = useState<Correction[]>([])
  const [erroCarga, setErroCarga] = useState<ApiError | null>(null)
  const [aviso, setAviso] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const [grupo, setGrupo] = useState<Grupo>('resumo')
  const [ocupado, setOcupado] = useState(false)

  const carregarLista = useCallback(async () => {
    const r = await api.fetchAnalyses(id)
    setEstado(r.state)
    setVersoes(r.analyses)
    return r
  }, [id])

  // Carga inicial.
  useEffect(() => {
    let ativo = true
    Promise.all([fetchBriefing(id), api.fetchAnalyses(id), api.fetchCorrections(id)])
      .then(([b, l, c]) => {
        if (!ativo) return
        setBriefing(b)
        setEstado(l.state)
        setVersoes(l.analyses)
        setCorrecoes(c)
      })
      .catch((e: unknown) => { if (ativo) setErroCarga(e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Erro inesperado.')) })
    return () => { ativo = false }
  }, [id])

  // Enquanto processa, atualiza a lista periodicamente.
  useEffect(() => {
    if (estado !== 'PROCESSING') return
    const t = setInterval(() => {
      carregarLista()
        .then((r) => {
          if (r.state === 'COMPLETED') setAviso({ tipo: 'ok', texto: 'Análise concluída. Revise os itens antes de usá-los.' })
          if (r.state === 'FAILED') setAviso({ tipo: 'erro', texto: r.analyses[0]?.errorMessage ?? 'A análise falhou.' })
        })
        .catch(() => {})
    }, ANALYSIS_POLL.ms)
    return () => clearInterval(t)
  }, [estado, carregarLista])

  const atual = versoes.find((v) => v.id === selecionada) ?? versoes.find((v) => v.status === 'COMPLETED') ?? null

  // Detalhe da versão exibida.
  useEffect(() => {
    if (!atual || atual.status !== 'COMPLETED') return
    let ativo = true
    api.fetchAnalysis(id, atual.id).then((d) => { if (ativo) setDetalhe(d) }).catch(() => {})
    return () => { ativo = false }
  }, [id, atual?.id, atual?.status, atual?.reviewedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  const perguntas = useMemo(() => Object.entries(detalhe?.sourceTitles ?? {}).filter(([k]) => !k.startsWith('correcao.')), [detalhe])

  if (erroCarga) return <ErrorMessage error={erroCarga} />
  if (!briefing || estado === null) return <Loading />

  const enviado = briefing.status === 'SUBMITTED'
  const ultima = versoes[0]
  const processando = estado === 'PROCESSING'
  const revisada = !!atual?.reviewedAt

  async function iniciar() {
    setOcupado(true)
    setAviso(null)
    try {
      await api.startAnalysis(id)
      setSelecionada(null)
      await carregarLista()
    } catch (e) {
      setAviso({ tipo: 'erro', texto: e instanceof ApiError ? e.message : 'Não foi possível iniciar a análise.' })
    } finally {
      setOcupado(false)
    }
  }

  async function revisar(itemId: string, body: Parameters<typeof api.reviewItem>[3]) {
    if (!detalhe) return
    const r = await api.reviewItem(id, detalhe.id, itemId, body)
    setDetalhe({ ...detalhe, review: { ...detalhe.review, items: { ...detalhe.review.items, [itemId]: r.review } } })
  }

  async function alternarRevisao() {
    if (!detalhe) return
    setOcupado(true)
    try {
      await api.setReviewStatus(id, detalhe.id, !revisada)
      await carregarLista()
      setAviso({ tipo: 'ok', texto: revisada ? 'Revisão reaberta.' : 'Revisão concluída.' })
    } catch (e) {
      setAviso({ tipo: 'erro', texto: e instanceof ApiError ? e.message : 'Não foi possível atualizar a revisão.' })
    } finally {
      setOcupado(false)
    }
  }

  const resultado = detalhe?.id === atual?.id ? detalhe?.result : null
  const contagem = resultado
    ? (() => {
        const ids = GRUPOS.slice(2).flatMap((g) => (resultado[g.chave as keyof typeof resultado] as { id: string }[]).map((i) => i.id))
        const dec = (d: string) => ids.filter((i) => (detalhe!.review.items[i]?.decision ?? 'PENDING') === d).length
        return { total: ids.length, aprovados: dec('APPROVED'), rejeitados: dec('REJECTED'), pendentes: dec('PENDING') }
      })()
    : null

  return (
    <section className="space-y-6">
      <p><Link to="/briefings" className="text-sm text-slate-600 hover:underline">← Briefings</Link></p>
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{briefing.companyName}</h1>
            <p className="mt-1 text-slate-600">{briefing.clientName} · {briefing.segment?.name}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={STATUS_TONES[briefing.status]}>{STATUS_LABELS[briefing.status]}</Badge>
            <Badge tone={ANALYSIS_STATE[estado].tom}>{ANALYSIS_STATE[estado].rotulo}</Badge>
          </div>
        </div>
        <BriefingTabs id={briefing.id} />
      </header>

      {aviso && <p role={aviso.tipo === 'erro' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${aviso.tipo === 'erro' ? 'border-red-200 bg-red-50 text-red-900' : 'border-emerald-200 bg-emerald-50 text-emerald-950'}`}>{aviso.texto}</p>}

      {!enviado && versoes.length === 0 && (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-slate-700">A análise fica disponível depois que o cliente enviar as respostas.</p>
      )}

      {enviado && estado === 'NOT_ANALYZED' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Analisar as respostas com IA</h2>
          <p className="text-sm text-slate-600">
            A IA lê as perguntas e respostas deste briefing e propõe requisitos, regras, módulos, riscos e perguntas complementares.
            É uma análise preliminar: tudo precisa da sua revisão. Dados de contato do cliente não são enviados.
          </p>
          <button type="button" onClick={iniciar} disabled={ocupado} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
            Iniciar análise
          </button>
        </div>
      )}

      {processando && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-sky-200 bg-sky-50 p-5 text-sky-950">
          <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-sky-300 border-t-sky-700" />
          <p>Analisando as respostas (versão {ultima?.version}). Isso pode levar alguns minutos; esta página se atualiza sozinha.</p>
        </div>
      )}

      {estado === 'FAILED' && ultima && (
        <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-5 text-red-950">
          <p className="font-medium">A análise (versão {ultima.version}) falhou.</p>
          <p className="text-sm">{ultima.errorMessage}</p>
          {enviado && <button type="button" onClick={iniciar} disabled={ocupado} className="min-h-11 rounded-lg bg-red-700 px-4 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50">Tentar novamente</button>}
        </div>
      )}

      {atual && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
          <label className="flex flex-wrap items-center gap-2">
            <span className="text-slate-600">Versão</span>
            <select value={atual.id} onChange={(e) => setSelecionada(e.target.value)} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3">
              {versoes.map((v) => (
                <option key={v.id} value={v.id} disabled={v.status !== 'COMPLETED'}>
                  {`v${v.version} · ${formatDate(v.startedAt, true)} · ${v.status === 'COMPLETED' ? (v.reviewedAt ? 'revisada' : 'concluída') : v.status === 'FAILED' ? 'falhou' : 'em andamento'}`}
                </option>
              ))}
            </select>
          </label>
          <p className="text-slate-500">{atual.provider} · {atual.model}</p>
          {enviado && !processando && (
            <button type="button" onClick={() => { if (window.confirm('Fazer uma nova análise? A versão atual continua guardada no histórico.')) void iniciar() }} disabled={ocupado} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium hover:bg-slate-50 disabled:opacity-50">
              Nova análise
            </button>
          )}
        </div>
      )}

      {resultado && detalhe && contagem && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-slate-700">
              {revisada ? `Revisão concluída em ${formatDate(atual!.reviewedAt, true)}.` : 'Análise preliminar, ainda não revisada.'}{' '}
              Aprovados: {contagem.aprovados} · Rejeitados: {contagem.rejeitados} · Sem decisão: {contagem.pendentes}
            </p>
            <button type="button" onClick={alternarRevisao} disabled={ocupado} className={`min-h-11 rounded-lg px-4 text-sm font-medium disabled:opacity-50 ${revisada ? 'border border-slate-300 hover:bg-slate-50' : 'bg-emerald-700 text-white hover:bg-emerald-800'}`}>
              {revisada ? 'Reabrir revisão' : 'Concluir revisão'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2 text-xs text-slate-600" aria-label="Legenda">
            {Object.entries(CLASSIFICATION).map(([k, c]) => <span key={k} className="inline-flex items-center gap-1"><Badge tone={c.tom}>{c.rotulo}</Badge> {c.explicacao}</span>)}
          </div>

          {detalhe.validationWarnings.length > 0 && (
            <details className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <summary className="cursor-pointer">A validação ajustou {detalhe.validationWarnings.length} ponto(s) da resposta da IA</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {detalhe.validationWarnings.map((w, i) => (
                  <li key={i}><span className="font-mono text-xs">{w.item}</span>: {w.issue === 'INVALID_SOURCE_REMOVED' ? `fonte "${w.detail}" não corresponde a uma resposta e foi removida` : w.issue === 'CONFIRMED_WITHOUT_SOURCE' ? 'estava como confirmado sem resposta que o sustentasse; passou a inferido' : `identificador renumerado (${w.detail})`}</li>
                ))}
              </ul>
            </details>
          )}

          <nav aria-label="Categorias da análise" className="flex gap-2 overflow-x-auto pb-1">
            {GRUPOS.map((g) => {
              const n = g.chave === 'resumo' || g.chave === 'diagnostico' ? null : (resultado[g.chave] as unknown[]).length
              return (
                <button key={g.chave} type="button" aria-pressed={grupo === g.chave} onClick={() => setGrupo(g.chave)} className={`min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium ring-1 ring-inset ${grupo === g.chave ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'}`}>
                  {g.rotulo}{n !== null && <> <span className="tabular-nums opacity-70">({n})</span></>}
                </button>
              )
            })}
          </nav>

          {grupo === 'resumo' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold">{resultado.executiveSummary.companyName} · {resultado.executiveSummary.segment}</h2>
              {([['Descrição do negócio', [resultado.executiveSummary.businessDescription]], ['Objetivo principal do sistema', [resultado.executiveSummary.mainObjective]], ['Principais problemas', resultado.executiveSummary.mainProblems], ['Resultado esperado pelo cliente', [resultado.executiveSummary.expectedOutcome]]] as const).map(([t, itens]) => (
                <div key={t}><h3 className="mb-2 text-sm font-medium text-slate-500">{t}</h3><StatementList items={[...itens]} titles={detalhe.sourceTitles} /></div>
              ))}
            </div>
          )}
          {grupo === 'diagnostico' && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              {([['Como o negócio funciona hoje', 'currentOperation'], ['Processos manuais', 'manualProcesses'], ['Dificuldades relatadas', 'reportedDifficulties'], ['O que pode ser automatizado', 'automationOpportunities'], ['Necessidades que parecem prioritárias', 'priorityNeeds']] as const).map(([t, k]) => (
                <div key={k}><h3 className="mb-2 text-sm font-medium text-slate-500">{t}</h3><StatementList items={resultado.diagnosis[k]} titles={detalhe.sourceTitles} /></div>
              ))}
            </div>
          )}
          {grupo !== 'resumo' && grupo !== 'diagnostico' && (
            <div className="space-y-3">
              {(resultado[grupo] as unknown as AnyItem[]).length === 0 && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">Nada identificado nesta categoria.</p>}
              {(resultado[grupo] as unknown as AnyItem[]).map((item) => (
                <ReviewItemCard key={`${detalhe.id}-${item.id}`} group={grupo} item={item} review={detalhe.review.items[item.id]} titles={detalhe.sourceTitles} readOnly={revisada} onSave={(b) => revisar(item.id, b)} />
              ))}
            </div>
          )}
        </>
      )}

      <CorrectionsPanel
        corrections={correcoes}
        questions={perguntas}
        onAdd={async (b) => { const c = await api.addCorrection(id, b); setCorrecoes((l) => [...l, c]) }}
      />
    </section>
  )
}
