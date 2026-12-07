import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { Badge } from '../components/Badge'
import { ErrorMessage, Loading } from '../components/PageState'
import { QuestionItem } from '../components/QuestionItem'
import { StatList } from '../components/StatList'
import { useAsync } from '../hooks/useAsync'
import { fetchQuestionnaire } from '../services/questionnaire.service'
import type { Question } from '../types/questionnaire'

const FILTROS = {
  todas: { rotulo: 'Todas', aceita: () => true },
  obrigatorias: { rotulo: 'Obrigatórias', aceita: (q: Question) => q.required },
  opcionais: { rotulo: 'Opcionais', aceita: (q: Question) => !q.required },
  condicionais: { rotulo: 'Condicionais', aceita: (q: Question) => q.showIf !== null },
} as const
type Filtro = keyof typeof FILTROS

export function QuestionnaireDetailPage() {
  const { slug = '' } = useParams()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  // Módulos de segmento podem ter regras que usam perguntas do universal: carrega os dois para descrevê-las.
  const { data, error, loading } = useAsync(async () => {
    const q = await fetchQuestionnaire(slug)
    const universal = q.kind === 'SEGMENT' ? await fetchQuestionnaire('universal') : null
    return { q, universal }
  }, [slug])

  const lookup = useMemo(() => {
    const m = new Map<string, Question>()
    for (const fonte of [data?.universal, data?.q]) for (const s of fonte?.sections ?? []) for (const p of s.questions) m.set(p.key, p)
    return m
  }, [data])

  if (loading) return <Loading />
  if (error) return <ErrorMessage error={error} />
  if (!data) return null
  const { q } = data
  const aceita = FILTROS[filtro].aceita

  return (
    <section className="space-y-6">
      <p><Link to="/questionarios" className="text-sm text-slate-600 hover:underline">← Questionários</Link></p>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="azul">{q.kind === 'UNIVERSAL' ? 'Parte A · universal' : `Parte B · ${q.segment?.name ?? ''}`}</Badge>
          <Badge>versão {q.version}</Badge>
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{q.title}</h1>
        {q.description && <p className="mt-1 text-slate-600">{q.description}</p>}
        {q.kind === 'SEGMENT' && (
          <p className="mt-1 text-sm text-slate-500">
            O cliente responde antes o <Link to="/questionarios/universal" className="underline">questionário universal</Link>.
          </p>
        )}
      </div>
      <StatList stats={q.stats} />

      <div role="group" aria-label="Filtrar perguntas" className="flex flex-wrap gap-2">
        {(Object.keys(FILTROS) as Filtro[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filtro === f}
            onClick={() => setFiltro(f)}
            className={`min-h-11 rounded-lg px-4 text-sm font-medium ring-1 ring-inset ${filtro === f ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'}`}
          >
            {FILTROS[f].rotulo}
          </button>
        ))}
      </div>

      <ol className="space-y-4">
        {q.sections.map((s) => {
          const perguntas = s.questions.filter(aceita)
          if (perguntas.length === 0) return null
          return (
            <li key={s.key} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{s.order}. {s.title}</h2>
              {s.description && <p className="mt-1 text-sm text-slate-600">{s.description}</p>}
              <ul className="mt-2">
                {perguntas.map((p) => (
                  <QuestionItem key={p.key} question={p} number={`${s.order}.${p.order}`} lookup={lookup} />
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
