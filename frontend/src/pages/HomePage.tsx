import { StatusBadge } from '../components/StatusBadge'
import { useApiHealth } from '../hooks/useApiHealth'

export function HomePage() {
  const { health, error, loading, refresh } = useApiHealth()

  const api = loading ? { tone: 'neutro' as const, texto: 'Verificando...' }
    : error ? { tone: 'erro' as const, texto: 'Indisponível' }
    : { tone: 'ok' as const, texto: 'Online' }
  const banco = !health ? { tone: 'neutro' as const, texto: '—' }
    : health.database === 'up' ? { tone: 'ok' as const, texto: 'Conectado' }
    : { tone: 'erro' as const, texto: 'Sem conexão' }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Fundação do projeto</h1>
        <p className="mt-1 text-slate-600">Status dos serviços usados pela ferramenta.</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-slate-500">API</dt>
            <dd className="mt-1"><StatusBadge tone={api.tone}>{api.texto}</StatusBadge></dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">Banco de dados</dt>
            <dd className="mt-1"><StatusBadge tone={banco.tone}>{banco.texto}</StatusBadge></dd>
          </div>
        </dl>
        {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
        {health && (
          <p className="mt-4 text-sm text-slate-500">
            Última verificação: {new Date(health.timestamp).toLocaleString('pt-BR')}
          </p>
        )}
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          Verificar novamente
        </button>
      </div>
    </section>
  )
}
