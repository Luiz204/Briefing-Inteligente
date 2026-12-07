import type { ApiError } from '../services/api'

export function Loading() {
  return <p className="text-slate-500" role="status">Carregando...</p>
}

export function ErrorMessage({ error }: { error: ApiError }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {error.message}
    </div>
  )
}
