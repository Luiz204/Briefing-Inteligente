// Correções do administrador: registro à parte das respostas do cliente, usado nas próximas análises.
import { useState } from 'react'
import { ApiError } from '../../services/api'
import type { Correction } from '../../types/analysis'
import { formatDate } from '../../utils/briefing'

interface Props {
  corrections: Correction[]
  questions: [key: string, title: string][]
  onAdd: (body: { questionKey?: string; text: string }) => Promise<void>
}

export function CorrectionsPanel({ corrections, questions, onAdd }: Props) {
  const [texto, setTexto] = useState('')
  const [pergunta, setPergunta] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const titulo = (k: string | null) => (k ? (questions.find(([q]) => q === k)?.[1] ?? k) : null)

  return (
    <section aria-labelledby="titulo-correcoes" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 id="titulo-correcoes" className="font-semibold">Correções do administrador</h2>
        <p className="mt-1 text-sm text-slate-600">
          Registre informações que o cliente corrigiu ou complementou depois. As respostas originais não mudam; as correções entram
          nas próximas análises, identificadas como informação do administrador.
        </p>
      </div>
      {corrections.length > 0 && (
        <ol className="space-y-2">
          {corrections.map((c) => (
            <li key={c.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
              {titulo(c.questionKey) && <p className="text-xs text-slate-500">Sobre: {titulo(c.questionKey)}</p>}
              <p className="text-slate-900">{c.text}</p>
              <p className="text-xs text-slate-500">{formatDate(c.createdAt, true)}{c.createdBy ? ` · ${c.createdBy}` : ''}</p>
            </li>
          ))}
        </ol>
      )}
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault()
          if (texto.trim().length < 3) return setErro('Escreva a correção.')
          setSalvando(true)
          setErro(null)
          try {
            await onAdd({ text: texto.trim(), ...(pergunta ? { questionKey: pergunta } : {}) })
            setTexto('')
            setPergunta('')
          } catch (err) {
            setErro(err instanceof ApiError ? err.message : 'Não foi possível salvar.')
          } finally {
            setSalvando(false)
          }
        }}
      >
        {questions.length > 0 && (
          <label className="block text-sm">
            <span className="text-slate-600">Pergunta relacionada (opcional)</span>
            <select value={pergunta} onChange={(e) => setPergunta(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="">Nenhuma em especial</option>
              {questions.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
            </select>
          </label>
        )}
        <label className="block text-sm">
          <span className="text-slate-600">Correção</span>
          <textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
        <button type="submit" disabled={salvando} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">Registrar correção</button>
      </form>
    </section>
  )
}
