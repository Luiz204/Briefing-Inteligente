import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { FormField } from '../components/FormField'
import { ErrorMessage, Loading } from '../components/PageState'
import { useAsync } from '../hooks/useAsync'
import { ApiError } from '../services/api'
import { createBriefing } from '../services/briefing.service'
import { fetchSegments } from '../services/questionnaire.service'

type Campos = { clientName: string; companyName: string; email: string; phone: string; segmentSlug: string }
const VAZIO: Campos = { clientName: '', companyName: '', email: '', phone: '', segmentSlug: '' }

/** Erros de campo devolvidos pela API (422) indexados pelo nome do campo. */
function errosPorCampo(err: ApiError): Partial<Record<keyof Campos, string>> {
  if (!Array.isArray(err.details)) return {}
  const r: Partial<Record<keyof Campos, string>> = {}
  for (const d of err.details as { path?: string; message?: string }[]) if (d.path) r[d.path as keyof Campos] ??= d.message ?? 'inválido'
  return r
}

export function NewBriefingPage() {
  const navigate = useNavigate()
  const segmentos = useAsync(fetchSegments, [])
  const [campos, setCampos] = useState<Campos>(VAZIO)
  const [erros, setErros] = useState<Partial<Record<keyof Campos, string>>>({})
  const [erroGeral, setErroGeral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const alterar = (k: keyof Campos) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setCampos((c) => ({ ...c, [k]: e.target.value }))

  async function criar(e: FormEvent) {
    e.preventDefault()
    const locais: typeof erros = {}
    if (campos.clientName.trim().length < 2) locais.clientName = 'informe o nome do cliente'
    if (campos.companyName.trim().length < 2) locais.companyName = 'informe o nome da empresa'
    if (!campos.segmentSlug) locais.segmentSlug = 'escolha um segmento'
    setErros(locais)
    setErroGeral(null)
    if (Object.keys(locais).length) return
    setEnviando(true)
    try {
      const r = await createBriefing({
        clientName: campos.clientName,
        companyName: campos.companyName,
        segmentSlug: campos.segmentSlug,
        ...(campos.email.trim() ? { email: campos.email } : {}),
        ...(campos.phone.trim() ? { phone: campos.phone } : {}),
      })
      navigate(`/briefings/${r.briefing.id}`, { state: { publicLink: r.publicLink } })
    } catch (err) {
      if (err instanceof ApiError) {
        setErros(errosPorCampo(err))
        setErroGeral(err.code === 'VALIDATION_ERROR' ? 'Confira os campos destacados.' : err.message)
      } else setErroGeral('Não foi possível criar o briefing agora.')
      setEnviando(false)
    }
  }

  return (
    <section className="max-w-xl space-y-6">
      <p><Link to="/briefings" className="text-sm text-slate-600 hover:underline">← Briefings</Link></p>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo briefing</h1>
        <p className="mt-1 text-slate-600">O cliente vai responder o questionário universal e o módulo do segmento escolhido.</p>
      </div>
      {segmentos.loading && <Loading />}
      {segmentos.error && <ErrorMessage error={segmentos.error} />}
      {segmentos.data && (
        <form onSubmit={criar} noValidate className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <FormField label="Nome do cliente" name="clientName" autoComplete="off" value={campos.clientName} onChange={alterar('clientName')} error={erros.clientName} />
          <FormField label="Nome da empresa" name="companyName" autoComplete="off" value={campos.companyName} onChange={alterar('companyName')} error={erros.companyName} />
          <FormField label="E-mail (opcional)" name="email" type="email" autoComplete="off" value={campos.email} onChange={alterar('email')} error={erros.email} />
          <FormField label="Telefone (opcional)" name="phone" type="tel" autoComplete="off" hint="Com DDD." value={campos.phone} onChange={alterar('phone')} error={erros.phone} />
          <div>
            <label htmlFor="segmentSlug" className="block text-sm font-medium text-slate-800">Segmento do negócio</label>
            <select
              id="segmentSlug"
              value={campos.segmentSlug}
              onChange={alterar('segmentSlug')}
              aria-invalid={erros.segmentSlug ? true : undefined}
              className={`mt-1 block min-h-11 w-full rounded-lg border bg-white px-3 text-base shadow-sm ${erros.segmentSlug ? 'border-red-400' : 'border-slate-300'}`}
            >
              <option value="">Escolha...</option>
              {segmentos.data.map((s) => (
                <option key={s.slug} value={s.slug}>{s.name}{s.questionnaire ? '' : ' (só o questionário universal)'}</option>
              ))}
            </select>
            {erros.segmentSlug && <p className="mt-1 text-sm text-red-700">{erros.segmentSlug}</p>}
          </div>
          {erroGeral && <p role="alert" className="text-sm text-red-700">{erroGeral}</p>}
          <button type="submit" disabled={enviando} className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50">
            {enviando ? 'Criando...' : 'Criar briefing'}
          </button>
        </form>
      )}
    </section>
  )
}
