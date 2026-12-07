import { useEffect, useRef } from 'react'
import type { Step } from '../../hooks/useBriefingForm'
import type { Answers } from '../../services/public-briefing.service'
import { QuestionField } from './QuestionField'

interface StepViewProps {
  step: Step
  partTitle: string
  answers: Answers
  errors: Record<string, string>
  onChange: (key: string, value: unknown) => void
}

/** Uma etapa (seção) com suas perguntas visíveis. */
export function StepView({ step, partTitle, answers, errors, onChange }: StepViewProps) {
  const titulo = useRef<HTMLHeadingElement>(null)
  // Ao trocar de etapa, leva o foco (e a leitura de tela) para o título.
  useEffect(() => {
    titulo.current?.focus()
    window.scrollTo?.({ top: 0 })
  }, [step.id])

  return (
    <section aria-labelledby={`titulo-${step.id}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <p className="text-sm font-medium text-slate-500">{partTitle}</p>
      <h1 id={`titulo-${step.id}`} ref={titulo} tabIndex={-1} className="mt-1 text-2xl font-semibold tracking-tight outline-none">
        {step.section.title}
      </h1>
      {step.section.description && <p className="mt-2 text-slate-600">{step.section.description}</p>}
      <div className="mt-6 space-y-8">
        {step.questions.map((q) => (
          <QuestionField key={q.key} question={q} value={answers[q.key]} error={errors[q.key]} onChange={(v) => onChange(q.key, v)} />
        ))}
      </div>
    </section>
  )
}
