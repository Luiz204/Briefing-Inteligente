import type { Classification, Source, Statement } from '../../types/analysis'
import { CLASSIFICATION } from '../../utils/analysis'
import { Badge } from '../Badge'

export function ClassificationBadge({ value }: { value: Classification }) {
  const c = CLASSIFICATION[value]
  return <span title={c.explicacao}><Badge tone={c.tom}>{c.rotulo}</Badge></span>
}

/** Perguntas e trechos das respostas que sustentam a informação. */
export function SourceList({ sources, titles }: { sources: Source[]; titles: Record<string, string> }) {
  if (sources.length === 0) return <p className="text-xs italic text-slate-500">Sem resposta do cliente que sustente diretamente esta informação.</p>
  return (
    <ul className="space-y-1" aria-label="Origem">
      {sources.map((s, i) => (
        <li key={`${s.questionKey}-${i}`} className="rounded-md bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700">
          <span className="font-medium">{titles[s.questionKey] ?? s.questionKey}</span>
          {s.excerpt && <span className="text-slate-600"> — “{s.excerpt}”</span>}
        </li>
      ))}
    </ul>
  )
}

/** Lista de afirmações (resumo e diagnóstico), cada uma com sua classificação e origem. */
export function StatementList({ items, titles, vazio = 'Nada identificado nas respostas.' }: { items: Statement[]; titles: Record<string, string>; vazio?: string }) {
  if (items.length === 0) return <p className="text-sm italic text-slate-500">{vazio}</p>
  return (
    <ul className="space-y-3">
      {items.map((s, i) => (
        <li key={i} className="space-y-1.5">
          <div className="flex flex-wrap items-start gap-2">
            <p className="min-w-0 flex-1 text-slate-900">{s.text}</p>
            <ClassificationBadge value={s.classification} />
          </div>
          <SourceList sources={s.sources} titles={titles} />
        </li>
      ))}
    </ul>
  )
}
