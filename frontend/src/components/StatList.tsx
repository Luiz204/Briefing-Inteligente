import type { QuestionnaireStats } from '../types/questionnaire'

export function StatList({ stats }: { stats: QuestionnaireStats }) {
  const itens = [
    ['Seções', stats.sections],
    ['Perguntas', stats.questions],
    ['Obrigatórias', stats.required],
    ['Condicionais', stats.conditional],
  ] as const
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          <dt className="text-xs text-slate-500">{rotulo}</dt>
          <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
