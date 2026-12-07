import type { Question } from '../types/questionnaire'
import { QUESTION_TYPE_LABELS } from '../utils/questionnaire'
import { Badge } from './Badge'
import { ConditionRule } from './ConditionRule'

interface QuestionItemProps {
  question: Question
  number: string
  lookup: ReadonlyMap<string, Question>
}

export function QuestionItem({ question: q, number, lookup }: QuestionItemProps) {
  return (
    <li className="flex gap-3 border-t border-slate-100 py-4 first:border-t-0" data-testid={`pergunta-${q.key}`}>
      <span className="w-7 shrink-0 pt-0.5 text-sm tabular-nums text-slate-400">{number}</span>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
          <p className="font-medium">{q.title}</p>
          <div className="flex shrink-0 flex-wrap gap-1.5">
            <Badge tone="azul">{QUESTION_TYPE_LABELS[q.type]}</Badge>
            {q.required ? <Badge tone="vermelho">Obrigatória</Badge> : <Badge>Opcional</Badge>}
            {q.showIf && <Badge tone="ambar">Condicional</Badge>}
          </div>
        </div>
        {q.description && <p className="text-sm text-slate-600">{q.description}</p>}
        {q.options && (
          <ul className="flex flex-wrap gap-1.5" aria-label="Opções">
            {q.options.map((o) => (
              <li key={o.value} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-700" title={o.value}>
                {o.label}
              </li>
            ))}
          </ul>
        )}
        {q.showIf && <ConditionRule condition={q.showIf} questions={lookup} />}
        <code className="block break-all text-xs text-slate-400">{q.key}</code>
      </div>
    </li>
  )
}
