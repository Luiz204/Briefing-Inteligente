import type { AnswerItem } from '../types/briefing'
import { formatAnswer } from '../utils/answers'

/** Resposta legível: seleção múltipla em lista de opções, textos longos com quebras de linha. */
export function AnswerValue({ item }: { item: AnswerItem }) {
  if (item.answer === null) {
    return <span className="italic text-slate-400">{item.required ? 'Sem resposta' : 'Não respondida (opcional)'}</span>
  }
  if (item.type === 'MULTIPLE_CHOICE' && Array.isArray(item.answer)) {
    return (
      <ul className="flex flex-wrap gap-1.5" aria-label="Opções marcadas">
        {item.answer.map((v) => (
          <li key={String(v)} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-sm text-slate-800">
            {formatAnswer({ type: 'SINGLE_CHOICE', options: item.options }, v)}
          </li>
        ))}
      </ul>
    )
  }
  return <span className="whitespace-pre-line break-words text-slate-900">{formatAnswer(item, item.answer)}</span>
}
