const TONS = {
  neutro: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  azul: 'bg-sky-50 text-sky-800 ring-sky-600/20',
  vermelho: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  ambar: 'bg-amber-50 text-amber-900 ring-amber-600/20',
  verde: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
} as const

interface BadgeProps {
  tone?: keyof typeof TONS
  children: React.ReactNode
}

export function Badge({ tone = 'neutro', children }: BadgeProps) {
  return <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONS[tone]}`}>{children}</span>
}
