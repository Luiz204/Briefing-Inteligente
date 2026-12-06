type Tone = 'ok' | 'erro' | 'neutro'

const TONES: Record<Tone, string> = {
  ok: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  erro: 'bg-red-50 text-red-800 ring-red-600/20',
  neutro: 'bg-slate-100 text-slate-700 ring-slate-500/20',
}
const DOTS: Record<Tone, string> = { ok: 'bg-emerald-500', erro: 'bg-red-500', neutro: 'bg-slate-400' }

interface StatusBadgeProps {
  tone: Tone
  children: React.ReactNode
}

export function StatusBadge({ tone, children }: StatusBadgeProps) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-medium ring-1 ring-inset ${TONES[tone]}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${DOTS[tone]}`} />
      {children}
    </span>
  )
}
