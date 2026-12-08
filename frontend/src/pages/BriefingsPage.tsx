import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { fetchBriefings } from '../services/briefing.service'
import { ANALYSIS_STATE } from '../utils/analysis'
import { formatDate, LIST_FILTERS, STATUS_LABELS, STATUS_TONES, type ListFilter } from '../utils/briefing'

export function BriefingsPage() {
  const { data, error, loading } = useAsync(fetchBriefings, [])
  const [filtro, setFiltro] = useState<ListFilter>('todos')
  const lista = (data ?? []).filter((b) => LIST_FILTERS[filtro].aceita(b))

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Briefings</h1>
          <p className="mt-1 text-slate-600">Levantamentos de requisitos enviados aos clientes.</p>
        </div>
        <Link to="/briefings/novo" className="inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700">
          Novo briefing
        </Link>
      </div>

      {loading && <Loading />}
      {error && <ErrorMessage error={error} />}
      {data && data.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
          Nenhum briefing ainda. Crie o primeiro e envie o link ao cliente.
        </div>
      )}
      {data && data.length > 0 && (
        <>
          <div role="group" aria-label="Filtrar por situação" className="flex flex-wrap gap-2">
            {(Object.keys(LIST_FILTERS) as ListFilter[]).map((f) => {
              const total = data.filter((b) => LIST_FILTERS[f].aceita(b)).length
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filtro === f}
                  onClick={() => setFiltro(f)}
                  className={`min-h-11 rounded-lg px-3 text-sm font-medium ring-1 ring-inset ${filtro === f ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50'}`}
                >
                  {LIST_FILTERS[f].rotulo} <span className="tabular-nums opacity-70">({total})</span>
                </button>
              )
            })}
          </div>
          {lista.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-slate-600">Nenhum briefing nesta situação.</p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
              {lista.map((b) => {
                const enviado = b.status === 'SUBMITTED'
                return (
                  <li key={b.id} className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${enviado ? 'border-l-4 border-l-emerald-500' : 'border-l-4 border-l-transparent'}`}>
                    <Link to={`/briefings/${b.id}`} className="min-w-0 flex-1 hover:underline">
                      <p className="font-medium">{b.companyName}</p>
                      <p className="text-sm text-slate-600">
                        {b.clientName} · {b.segment?.name ?? 'Sem segmento'} · {enviado ? `enviado em ${formatDate(b.submittedAt)}` : `criado em ${formatDate(b.createdAt)}`}
                      </p>
                    </Link>
                    <div className="flex flex-wrap items-center gap-2">
                      {enviado ? (
                        <Badge tone={ANALYSIS_STATE[b.analysisState ?? 'NOT_ANALYZED'].tom}>{ANALYSIS_STATE[b.analysisState ?? 'NOT_ANALYZED'].rotulo}</Badge>
                      ) : (
                        <Badge tone={STATUS_TONES[b.status]}>{STATUS_LABELS[b.status]}</Badge>
                      )}
                      {(enviado || b.status === 'IN_PROGRESS') && (
                        <Link to={`/briefings/${b.id}/respostas`} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 text-sm font-medium hover:bg-slate-50">
                          {enviado ? 'Ver respostas' : 'Ver rascunho'}
                        </Link>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
