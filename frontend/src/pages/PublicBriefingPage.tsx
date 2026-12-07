// Página aberta pelo link do cliente. Nesta etapa ela só confere o link e mostra a situação;
// o formulário de respostas entra na próxima etapa.
import { useLocation } from 'react-router'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/api'
import { openPublicBriefing, tokenFromHash } from '../services/public-briefing.service'

export function PublicBriefingPage() {
  const { hash } = useLocation()
  const token = tokenFromHash(hash)
  const r = useAsync(
    () => (token ? openPublicBriefing(token) : Promise.reject(new ApiError(404, 'LINK_NOT_FOUND', 'Link inválido. Confira o endereço recebido ou peça um novo link.'))),
    [token],
  )

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <p className="text-sm text-slate-500">Briefing Inteligente · Feito em Código</p>
      <div className="mt-4">
        {r.loading && <Loading />}
        {r.error && <ErrorMessage error={r.error} />}
        {r.data && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h1 className="text-2xl font-semibold tracking-tight">Olá, {r.data.briefing.clientName}!</h1>
            <p className="text-slate-700">
              Este é o questionário para entendermos as necessidades de <strong>{r.data.briefing.companyName}</strong> ({r.data.briefing.segment}).
            </p>
            <p className="text-slate-700">
              São {r.data.questionnaires.reduce((n, q) => n + q.sections.reduce((m, s) => m + s.questions.length, 0), 0)} perguntas, em{' '}
              {r.data.questionnaires.reduce((n, q) => n + q.sections.length, 0)} etapas.
            </p>
            <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">O formulário de respostas estará disponível em breve neste mesmo link.</p>
          </div>
        )}
      </div>
    </div>
  )
}
