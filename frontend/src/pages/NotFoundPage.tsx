import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <Link to="/briefings" className="text-slate-700 underline">Voltar aos briefings</Link>
    </section>
  )
}
