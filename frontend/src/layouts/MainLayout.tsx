import { NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from '../contexts/AuthContext'

const LINKS = [
  { to: '/briefings', rotulo: 'Briefings' },
  { to: '/questionarios', rotulo: 'Questionários' },
  { to: '/status', rotulo: 'Status' },
]

export function MainLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function sair() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-lg font-semibold tracking-tight">Briefing Inteligente</p>
            <p className="text-sm text-slate-500">Feito em Código · ferramenta interna</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Principal" className="flex flex-wrap gap-1">
              {LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  className={({ isActive }) =>
                    `inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium ${isActive ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'}`
                  }
                >
                  {l.rotulo}
                </NavLink>
              ))}
            </nav>
            <span className="hidden text-sm text-slate-500 sm:inline" title={user?.email}>{user?.name}</span>
            <button type="button" onClick={sair} className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
              Sair
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <Outlet />
      </main>
    </div>
  )
}
