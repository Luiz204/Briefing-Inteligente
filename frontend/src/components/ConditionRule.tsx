import type { Condition, Question } from '../types/questionnaire'
import { describeCondition } from '../utils/questionnaire'

interface ConditionRuleProps {
  condition: Condition
  questions: ReadonlyMap<string, Question>
}

/** Regra condicional legível: "Exibida quando «pergunta» for «Sim»". */
export function ConditionRule({ condition, questions }: ConditionRuleProps) {
  const { joiner, parts } = describeCondition(condition, questions)
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
      <span className="font-medium">Exibida quando </span>
      {parts.map((p, i) => (
        <span key={`${p.questionKey}-${i}`}>
          {i > 0 && <span className="font-medium"> {joiner} </span>}
          «{p.questionTitle}» {p.operator} <strong>«{p.value}»</strong>
          <code className="ml-1 break-all text-xs text-amber-800/80">({p.questionKey})</code>
        </span>
      ))}
    </div>
  )
}
