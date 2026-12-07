import { Link } from 'react-router'
import { Badge } from '../components/Badge'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { fetchBriefings } from '../services/briefing.service'
import { formatDate, STATUS_LABELS, STATUS_TONES } from '../utils/briefing'

export function BriefingsPage() {
  const { data, error, loading } = useAsync(fetchBriefings, [])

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
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white shadow-sm">
          {data.map((b) => (
            <li key={b.id}>
              <Link to={`/briefings/${b.id}`} className="flex flex-col gap-2 p-4 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{b.companyName}</p>
                  <p className="text-sm text-slate-600">
                    {b.clientName} · {b.segment?.name ?? 'Sem segmento'} · criado em {formatDate(b.createdAt)}
                  </p>
                </div>
                <Badge tone={STATUS_TONES[b.status]}>{STATUS_LABELS[b.status]}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
