import { NavLink } from 'react-router'

/** Abas do briefing: visão geral, respostas do cliente e análise de requisitos. */
export function BriefingTabs({ id }: { id: string }) {
  const aba = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium ${isActive ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'}`
  return (
    <nav aria-label="Seções do briefing" className="flex gap-1 overflow-x-auto border-b border-slate-200">
      <NavLink to={`/briefings/${id}`} end className={aba}>Visão geral</NavLink>
      <NavLink to={`/briefings/${id}/respostas`} className={aba}>Respostas</NavLink>
      <NavLink to={`/briefings/${id}/analise`} className={aba}>Análise de requisitos</NavLink>
    </nav>
  )
}
