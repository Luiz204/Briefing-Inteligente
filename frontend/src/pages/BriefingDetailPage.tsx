import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { Badge } from '../components/Badge'
import { BriefingTabs } from '../components/BriefingTabs'
import { CopyLink } from '../components/CopyLink'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/api'
import { fetchBriefing, regenerateLink } from '../services/briefing.service'
import type { BriefingDetail, PublicLink } from '../types/briefing'
import { formatDate, STATUS_LABELS, STATUS_TONES } from '../utils/briefing'

const SITUACAO_LINK: Record<BriefingDetail['linkState'], string> = {
  valid: 'Link válido',
  expired: 'Link expirado',
  submitted: 'Briefing já enviado: o link não aceita mais respostas',
}

export function BriefingDetailPage() {
  const { id = '' } = useParams()
  const location = useLocation()
  const inicial = (location.state as { publicLink?: PublicLink } | null)?.publicLink ?? null
  const carregado = useAsync(() => fetchBriefing(id), [id])
  const [atualizado, setAtualizado] = useState<BriefingDetail | null>(null)
  const [link, setLink] = useState<PublicLink | null>(inicial)
  const [confirmarReabertura, setConfirmarReabertura] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const [gerando, setGerando] = useState(false)

  if (carregado.loading) return <Loading />
  if (carregado.error) return <ErrorMessage error={carregado.error} />
  const b = atualizado ?? carregado.data
  if (!b) return null

  async function gerarNovoLink(reopen: boolean) {
    setErroAcao(null)
    setGerando(true)
    try {
      const r = await regenerateLink(b!.id, reopen)
      setAtualizado(r.briefing)
      setLink(r.publicLink)
      setConfirmarReabertura(false)
    } catch (err) {
      setErroAcao(err instanceof ApiError ? err.message : 'Não foi possível gerar o link.')
    } finally {
      setGerando(false)
    }
  }

  const enviado = b.status === 'SUBMITTED'

  return (
    <section className="space-y-6">
      <p><Link to="/briefings" className="text-sm text-slate-600 hover:underline">← Briefings</Link></p>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{b.companyName}</h1>
          <p className="mt-1 text-slate-600">{b.segment?.name ?? 'Sem segmento'}</p>
        </div>
        <Badge tone={STATUS_TONES[b.status]}>{STATUS_LABELS[b.status]}</Badge>
      </div>
      <BriefingTabs id={b.id} />

      {link && <CopyLink link={link} />}

      {enviado && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-sm text-emerald-950">O cliente enviou as respostas em {formatDate(b.submittedAt, true)}.</p>
          <Link to={`/briefings/${b.id}/respostas`} className="inline-flex min-h-11 items-center rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800">
            Ver respostas
          </Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Cliente</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-slate-500">Nome</dt><dd>{b.clientName}</dd></div>
            <div><dt className="text-slate-500">Empresa</dt><dd>{b.companyName}</dd></div>
            <div><dt className="text-slate-500">E-mail</dt><dd>{b.email ?? '—'}</dd></div>
            <div><dt className="text-slate-500">Telefone</dt><dd>{b.phone ?? '—'}</dd></div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Situação</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div><dt className="text-slate-500">Link</dt><dd>{SITUACAO_LINK[b.linkState]}</dd></div>
            <div><dt className="text-slate-500">Validade do link</dt><dd>{b.linkExpiresAt ? formatDate(b.linkExpiresAt, true) : 'Sem prazo'}</dd></div>
            <div><dt className="text-slate-500">Criado em</dt><dd>{formatDate(b.createdAt, true)}</dd></div>
            <div><dt className="text-slate-500">Início do preenchimento</dt><dd>{formatDate(b.startedAt, true)}</dd></div>
            <div><dt className="text-slate-500">Enviado em</dt><dd>{formatDate(b.submittedAt, true)}</dd></div>
            <div><dt className="text-slate-500">Perguntas respondidas</dt><dd>{b.answeredQuestions}</dd></div>
          </dl>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="font-semibold">Análise de requisitos</h2>
          <p className="mt-1 text-sm text-slate-600">
            {enviado ? 'Análise das respostas com apoio de IA, para revisão do administrador.' : 'Disponível depois que o cliente enviar as respostas.'}
          </p>
        </div>
        {enviado && (
          <Link to={`/briefings/${b.id}/analise`} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">
            Abrir análise
          </Link>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Questionário enviado</h2>
        <p className="mt-1 text-sm text-slate-600">Estrutura guardada na criação do briefing; mudanças posteriores nos questionários não a alteram.</p>
        <ul className="mt-3 space-y-1 text-sm">
          {b.questionnaire.questionnaires.map((q) => (
            <li key={q.slug}>
              <Link to={`/questionarios/${q.slug}`} className="underline">{q.title}</Link> · versão {q.version} · {q.questions} perguntas ({q.required} obrigatórias)
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Novo link</h2>
        <p className="mt-1 text-sm text-slate-600">
          Gera outro link para o cliente (por exemplo, se o anterior se perdeu ou expirou). O link anterior deixa de funcionar.
        </p>
        {enviado && !confirmarReabertura && (
          <button type="button" onClick={() => setConfirmarReabertura(true)} className="mt-3 min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">
            Reabrir para o cliente
          </button>
        )}
        {enviado && confirmarReabertura && (
          <div className="mt-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p>As respostas já foram enviadas. Reabrir permite que o cliente as altere e envie de novo. Confirma?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={gerando} onClick={() => gerarNovoLink(true)} className="min-h-11 rounded-lg bg-amber-700 px-4 font-medium text-white hover:bg-amber-800 disabled:opacity-50">
                Reabrir e gerar link
              </button>
              <button type="button" onClick={() => setConfirmarReabertura(false)} className="min-h-11 rounded-lg border border-amber-300 px-4 font-medium">
                Cancelar
              </button>
            </div>
          </div>
        )}
        {!enviado && (
          <button type="button" disabled={gerando} onClick={() => gerarNovoLink(false)} className="mt-3 min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
            {gerando ? 'Gerando...' : 'Gerar novo link'}
          </button>
        )}
        {erroAcao && <p role="alert" className="mt-2 text-sm text-red-700">{erroAcao}</p>}
      </div>
    </section>
  )
}
