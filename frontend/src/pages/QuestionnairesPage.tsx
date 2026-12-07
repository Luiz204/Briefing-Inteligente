import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { ErrorMessage, Loading } from '../components/PageState'
import { StatList } from '../components/StatList'
import { useAsync } from '../hooks/useAsync'
import { fetchQuestionnaires, fetchSegments } from '../services/questionnaire.service'

export function QuestionnairesPage() {
  const { data, error, loading } = useAsync(() => Promise.all([fetchQuestionnaires(), fetchSegments()]), [])
  if (loading) return <Loading />
  if (error) return <ErrorMessage error={error} />
  if (!data) return null
  const [questionarios, segmentos] = data
  const universal = questionarios.find((q) => q.kind === 'UNIVERSAL')

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Questionários</h1>
        <p className="mt-1 text-slate-600">
          Todo briefing usa o questionário universal (Parte A) e, depois dele, o módulo do segmento do cliente (Parte B).
        </p>
      </div>

      {universal && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <Badge tone="azul">Parte A</Badge>
              <h2 className="mt-1 text-lg font-semibold">{universal.title}</h2>
              {universal.description && <p className="text-sm text-slate-600">{universal.description}</p>}
            </div>
            <Link to={`/questionarios/${universal.slug}`} className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">
              Ver perguntas
            </Link>
          </div>
          <div className="mt-4"><StatList stats={universal.stats} /></div>
        </div>
      )}

      <div>
        <h2 className="text-lg font-semibold">Segmentos e módulos (Parte B)</h2>
        <ul className="mt-3 grid gap-4 sm:grid-cols-2">
          {segmentos.map((s) => (
            <li key={s.slug} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="font-semibold">{s.name}</h3>
              {s.description && <p className="mt-1 text-sm text-slate-600">{s.description}</p>}
              {s.questionnaire ? (
                <>
                  <p className="mt-3 text-sm text-slate-700">
                    {s.questionnaire.stats.questions} perguntas em {s.questionnaire.stats.sections} seções ·{' '}
                    {s.questionnaire.stats.required} obrigatórias · {s.questionnaire.stats.conditional} condicionais
                  </p>
                  <Link to={`/questionarios/${s.questionnaire.slug}`} className="mt-3 inline-flex min-h-11 items-center self-start rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">
                    Ver módulo
                  </Link>
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500">Sem módulo específico: usa só o questionário universal.</p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
