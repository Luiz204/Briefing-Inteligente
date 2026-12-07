// Revisão das respostas do cliente (somente leitura), organizadas pelas seções do questionário enviado.
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AnswerValue } from '../components/AnswerValue'
import { Badge } from '../components/Badge'
import { BriefingTabs } from '../components/BriefingTabs'
import { ConditionRule } from '../components/ConditionRule'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { fetchBriefingAnswers } from '../services/briefing.service'
import type { AnswerItem } from '../types/briefing'
import type { Question } from '../types/questionnaire'
import { FLAG_LABELS, formatDate, STATUS_LABELS, STATUS_TONES } from '../utils/briefing'

const precisaAtencao = (q: AnswerItem) => q.shown && q.flags.some((f) => f !== 'OPTIONAL_UNANSWERED')

export function BriefingAnswersPage() {
  const { id = '' } = useParams()
  const { data, error, loading } = useAsync(() => fetchBriefingAnswers(id), [id])
  const [soAtencao, setSoAtencao] = useState(false)
  const [mostrarOcultas, setMostrarOcultas] = useState(false)

  // Perguntas do snapshot por chave, para descrever as regras das perguntas não exibidas.
  const lookup = useMemo(() => {
    const m = new Map<string, Question>()
    for (const s of data?.sections ?? []) for (const q of s.questions) m.set(q.key, { ...q, order: 0 })
    return m
  }, [data])

  if (loading) return <Loading />
  if (error) return <ErrorMessage error={error} />
  if (!data) return null
  const { briefing: b, summary } = data

  const visiveis = (qs: AnswerItem[]) => qs.filter((q) => (q.shown || mostrarOcultas) && (!soAtencao || precisaAtencao(q)))
  const secoes = data.sections.map((s) => ({ ...s, itens: visiveis(s.questions) })).filter((s) => s.itens.length > 0)
  const enviado = b.status === 'SUBMITTED'

  return (
    <section className="space-y-6">
      <p><Link to="/briefings" className="text-sm text-slate-600 hover:underline">← Briefings</Link></p>

      <header className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{b.companyName}</h1>
            <p className="mt-1 text-slate-600">{b.clientName} · {b.segment.name}</p>
          </div>
          <Badge tone={STATUS_TONES[b.status]}>{STATUS_LABELS[b.status]}</Badge>
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">E-mail</dt><dd className="break-all">{b.email ?? '—'}</dd></div>
          <div><dt className="text-slate-500">Telefone</dt><dd>{b.phone ?? '—'}</dd></div>
          <div><dt className="text-slate-500">Enviado em</dt><dd>{formatDate(b.submittedAt, true)}</dd></div>
        </dl>
        <BriefingTabs id={b.id} />
      </header>

      {!enviado && (
        <p role="status" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
          {b.status === 'CREATED' ? 'O cliente ainda não começou a responder.' : 'O cliente ainda não enviou: estas são as respostas salvas no rascunho até agora.'}
        </p>
      )}

      {!data.integrity.consistent && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-medium">Há respostas guardadas que não batem com o questionário enviado. Elas não foram alteradas.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data.integrity.issues.map((i) => <li key={`${i.question}-${i.code}`}><code className="text-xs">{i.question}</code>: {i.message}</li>)}
          </ul>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([
          ['Respondidas', `${summary.answered} de ${summary.shown}`],
          ['Opcionais em branco', summary.unansweredOptional],
          ['Pontos de atenção', summary.attention],
          ['Não exibidas ao cliente', summary.notShown],
        ] as const).map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
            <dt className="text-xs text-slate-500">{rotulo}</dt>
            <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="inline-flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={soAtencao} onChange={(e) => setSoAtencao(e.target.checked)} className="size-4" />
          Só pontos de atenção
        </label>
        <label className="inline-flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={mostrarOcultas} onChange={(e) => setMostrarOcultas(e.target.checked)} className="size-4" />
          Mostrar perguntas não exibidas ao cliente
        </label>
      </div>

      {secoes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">Nada a mostrar com estes filtros.</p>
      ) : (
        <div className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-8">
          {/* Navegação por seções: lateral fixa no computador; seletor no celular */}
          <nav aria-label="Seções do questionário" className="mb-4 lg:mb-0">
            <label className="block lg:hidden">
              <span className="sr-only">Ir para a seção</span>
              <select
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3"
                defaultValue=""
                onChange={(e) => document.getElementById(`secao-${e.target.value}`)?.scrollIntoView({ behavior: 'smooth' })}
              >
                <option value="" disabled>Ir para a seção...</option>
                {secoes.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
            <ol className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] space-y-0.5 overflow-y-auto text-sm lg:block">
              {secoes.map((s) => {
                const atencao = s.itens.filter(precisaAtencao).length
                return (
                  <li key={s.id}>
                    <a href={`#secao-${s.id}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-slate-700 hover:bg-slate-100">
                      <span className="truncate">{s.title}</span>
                      {atencao > 0 && <span className="shrink-0 rounded-full bg-amber-100 px-1.5 text-xs text-amber-900" title="Pontos de atenção">{atencao}</span>}
                    </a>
                  </li>
                )
              })}
            </ol>
          </nav>

          <div className="space-y-4">
            {secoes.map((s, i) => (
              <section key={s.id} id={`secao-${s.id}`} aria-labelledby={`titulo-secao-${s.id}`} className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                {(i === 0 || secoes[i - 1]!.part !== s.part) && (
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{s.part === 'UNIVERSAL' ? 'Sobre a empresa' : `Segmento · ${b.segment.name}`}</p>
                )}
                <h2 id={`titulo-secao-${s.id}`} className="mt-1 text-lg font-semibold">{s.title}</h2>
                <dl className="mt-3 divide-y divide-slate-100">
                  {s.itens.map((q) => (
                    <div key={q.key} className={`py-3 ${q.shown ? '' : 'opacity-70'}`} data-testid={`resposta-${q.key}`}>
                      <dt className="text-sm text-slate-600">{q.title}</dt>
                      <dd className="mt-1">
                        {q.shown ? <AnswerValue item={q} /> : <span className="text-sm italic text-slate-400">Não exibida ao cliente</span>}
                      </dd>
                      {!q.shown && q.showIf && <div className="mt-2"><ConditionRule condition={q.showIf} questions={lookup} /></div>}
                      {q.shown && q.flags.some((f) => f !== 'OPTIONAL_UNANSWERED') && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {q.flags.filter((f) => f !== 'OPTIONAL_UNANSWERED').map((f) => (
                            <Badge key={f} tone={f === 'REQUIRED_UNANSWERED' || f === 'INVALID_VALUE' ? 'vermelho' : 'ambar'}>{FLAG_LABELS[f as keyof typeof FLAG_LABELS]}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
