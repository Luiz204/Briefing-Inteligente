// Campo de uma pergunta, escolhido pelo tipo vindo da API (o mesmo componente serve a todos os segmentos).
import { useState } from 'react'
import type { Question } from '../../types/questionnaire'
import { currencyToText, parseCurrency, parseNumber } from '../../utils/answers'

interface QuestionFieldProps {
  question: Question
  value: unknown
  error?: string | undefined
  onChange: (value: unknown) => void
}

const CAMPO =
  'block w-full rounded-xl border bg-white px-4 text-base text-slate-900 shadow-sm outline-none transition focus:border-slate-500 focus:ring-2 focus:ring-slate-300'

export function QuestionField({ question: q, value, error, onChange }: QuestionFieldProps) {
  const id = `q-${q.key}`
  const idDesc = q.description ? `${id}-desc` : undefined
  const idErro = error ? `${id}-erro` : undefined
  const descritoPor = [idDesc, idErro].filter(Boolean).join(' ') || undefined
  const borda = error ? 'border-red-400' : 'border-slate-300'
  const ehGrupo = q.type === 'BOOLEAN' || q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE'

  const titulo = (
    <>
      <span className="text-base font-medium text-slate-900">{q.title}</span>
      {!q.required && <span className="ml-2 text-sm font-normal text-slate-500">(opcional)</span>}
    </>
  )
  const descricao = q.description && <p id={idDesc} className="mt-1 text-sm text-slate-600">{q.description}</p>
  const mensagem = error && <p id={idErro} className="mt-2 text-sm font-medium text-red-700">{error}</p>

  if (ehGrupo) {
    const opcoes = q.type === 'BOOLEAN' ? [{ value: 'true', label: 'Sim' }, { value: 'false', label: 'Não' }] : (q.options ?? [])
    const multipla = q.type === 'MULTIPLE_CHOICE'
    const marcadas = Array.isArray(value) ? (value as string[]) : []
    const marcada = (v: string) => (multipla ? marcadas.includes(v) : q.type === 'BOOLEAN' ? String(value) === v : value === v)
    const alternar = (v: string) => {
      if (multipla) onChange(marcadas.includes(v) ? marcadas.filter((x) => x !== v) : [...marcadas, v])
      else onChange(q.type === 'BOOLEAN' ? v === 'true' : v)
    }
    return (
      <fieldset aria-describedby={descritoPor} aria-invalid={error ? true : undefined} data-question={q.key}>
        <legend>{titulo}</legend>
        {descricao}
        {multipla && <p className="mt-1 text-sm text-slate-500">Marque todas as que se aplicam.</p>}
        <div className={`mt-3 grid gap-2 ${q.type === 'BOOLEAN' ? 'grid-cols-2 sm:max-w-sm' : 'sm:grid-cols-2'}`}>
          {opcoes.map((o) => {
            const ativo = marcada(o.value)
            return (
              <label
                key={o.value}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-base transition ${
                  ativo ? 'border-slate-900 bg-slate-900 text-white' : `${borda} bg-white text-slate-800 hover:border-slate-400`
                } has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-slate-400`}
              >
                <input
                  type={multipla ? 'checkbox' : 'radio'}
                  name={id}
                  value={o.value}
                  checked={ativo}
                  onChange={() => alternar(o.value)}
                  className="sr-only"
                />
                <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center border ${multipla ? 'rounded-md' : 'rounded-full'} ${ativo ? 'border-white' : 'border-slate-400'}`}>
                  {ativo && <span className={`${multipla ? 'size-2.5 rounded-sm' : 'size-2.5 rounded-full'} bg-white`} />}
                </span>
                {o.label}
              </label>
            )
          })}
        </div>
        {mensagem}
      </fieldset>
    )
  }

  const comuns = {
    id,
    'aria-describedby': descritoPor,
    'aria-invalid': error ? true : undefined,
    'data-question': q.key,
  } as const

  let controle: React.ReactNode
  switch (q.type) {
    case 'LONG_TEXT':
      controle = (
        <textarea {...comuns} rows={4} maxLength={5000} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${borda} min-h-28 py-3`} />
      )
      break
    case 'NUMBER':
      controle = <TextoConvertido {...comuns} valor={value} inputMode="numeric" paraTexto={(v) => (typeof v === 'number' ? String(v) : typeof v === 'string' ? v : '')} converter={parseNumber} onChange={onChange} className={`${CAMPO} ${borda} min-h-12 sm:max-w-xs`} />
      break
    case 'CURRENCY':
      controle = (
        <div className="relative sm:max-w-xs">
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-slate-500">R$</span>
          <TextoConvertido {...comuns} valor={value} inputMode="decimal" placeholder="0,00" paraTexto={currencyToText} converter={parseCurrency} onChange={onChange} className={`${CAMPO} ${borda} min-h-12 pl-11`} />
        </div>
      )
      break
    case 'DATE':
      controle = <input {...comuns} type="date" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${borda} min-h-12 sm:max-w-xs`} />
      break
    case 'EMAIL':
      controle = <input {...comuns} type="email" inputMode="email" autoComplete="email" maxLength={200} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${borda} min-h-12`} />
      break
    case 'PHONE':
      controle = <input {...comuns} type="tel" inputMode="tel" autoComplete="tel" placeholder="(11) 98765-4321" maxLength={30} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${borda} min-h-12 sm:max-w-xs`} />
      break
    default:
      controle = <input {...comuns} type="text" maxLength={200} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.target.value)} className={`${CAMPO} ${borda} min-h-12`} />
  }

  return (
    <div>
      <label htmlFor={id} className="block">{titulo}</label>
      {descricao}
      <div className="mt-3">{controle}</div>
      {mensagem}
    </div>
  )
}

/** Campo de texto para número e moeda: mostra o que a pessoa digita e entrega o valor convertido. */
function TextoConvertido({
  valor,
  paraTexto,
  converter,
  onChange,
  ...input
}: {
  valor: unknown
  paraTexto: (v: unknown) => string
  converter: (t: string) => unknown
  onChange: (v: unknown) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'>) {
  const [texto, setTexto] = useState(() => paraTexto(valor))
  return (
    <input
      {...input}
      type="text"
      value={texto}
      onChange={(e) => {
        setTexto(e.target.value)
        onChange(converter(e.target.value))
      }}
    />
  )
}
