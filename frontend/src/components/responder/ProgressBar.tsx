interface ProgressBarProps {
  current: number
  total: number
  answered: number
}

/** Progresso por etapas visíveis (a quantidade pode mudar conforme as respostas abrem ou fecham perguntas). */
export function ProgressBar({ current, total, answered }: ProgressBarProps) {
  const pct = total > 0 ? Math.round(((current - 1) / total) * 100) : 0
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm text-slate-600">
        <span>Etapa {current} de {total}</span>
        <span>{answered} {answered === 1 ? 'resposta' : 'respostas'} até aqui</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Progresso" aria-valuemin={0} aria-valuemax={total} aria-valuenow={current - 1} aria-valuetext={`Etapa ${current} de ${total}`}>
        <div className="h-full rounded-full bg-slate-900 transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
