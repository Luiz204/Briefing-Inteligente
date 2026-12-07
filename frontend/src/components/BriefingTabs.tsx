import { NavLink } from 'react-router'

/** Abas do briefing: visão geral e respostas (a análise por IA entra numa próxima etapa). */
export function BriefingTabs({ id }: { id: string }) {
  const aba = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-medium ${isActive ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`
  return (
    <nav aria-label="Seções do briefing" className="flex gap-1 border-b border-slate-200">
      <NavLink to={`/briefings/${id}`} end className={aba}>Visão geral</NavLink>
      <NavLink to={`/briefings/${id}/respostas`} className={aba}>Respostas</NavLink>
    </nav>
  )
}
