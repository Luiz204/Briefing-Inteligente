import type { Step } from '../../hooks/useBriefingForm'
import { isAnswered } from '../../hooks/useBriefingForm'
import type { Answers } from '../../services/public-briefing.service'
import { formatAnswer } from '../../utils/answers'

interface ReviewViewProps {
  steps: Step[]
  answers: Answers
  errors: Record<string, string>
  onEdit: (stepId: string) => void
}

/** Revisão: respostas organizadas por etapa, com atalho para corrigir. */
export function ReviewView({ steps, answers, errors, onEdit }: ReviewViewProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Revise suas respostas</h1>
        <p className="mt-2 text-slate-600">Confira se está tudo certo. Você pode voltar a qualquer etapa para corrigir antes de enviar.</p>
      </div>
      {steps.map((s) => {
        const comErro = s.questions.some((q) => errors[q.key])
        return (
          <section key={s.id} aria-label={s.section.title} className={`rounded-2xl border bg-white p-5 shadow-sm sm:p-6 ${comErro ? 'border-red-300' : 'border-slate-200'}`}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold">{s.section.title}</h2>
              <button type="button" onClick={() => onEdit(s.id)} className="min-h-11 shrink-0 rounded-lg border border-slate-300 px-4 text-sm font-medium hover:bg-slate-50">
                Editar
              </button>
            </div>
            <dl className="mt-3 divide-y divide-slate-100">
              {s.questions.map((q) => {
                const v = answers[q.key]
                return (
                  <div key={q.key} className="py-3">
                    <dt className="text-sm text-slate-600">{q.title}</dt>
                    <dd className={`mt-0.5 whitespace-pre-line break-words ${isAnswered(v) ? 'text-slate-900' : 'text-slate-400'}`}>
                      {isAnswered(v) ? formatAnswer(q, v) : q.required ? 'Sem resposta (obrigatória)' : 'Sem resposta'}
                    </dd>
                    {errors[q.key] && <p className="mt-1 text-sm font-medium text-red-700">{errors[q.key]}</p>}
                  </div>
                )
              })}
            </dl>
          </section>
        )
      })}
    </div>
  )
}
