import { useEffect, useState } from 'react'
import { ApiError } from '../services/api'

interface AsyncState<T> {
  data: T | null
  error: ApiError | null
  loading: boolean
}

/** Carrega dados assíncronos; recarrega quando as dependências mudam e ignora respostas antigas. */
export function useAsync<T>(load: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> {
  const [state, setState] = useState<AsyncState<T> & { key: string }>({ data: null, error: null, loading: true, key: '' })
  const key = JSON.stringify(deps)

  useEffect(() => {
    let ativo = true
    load()
      .then((data) => { if (ativo) setState({ data, error: null, loading: false, key }) })
      .catch((e: unknown) => {
        if (!ativo) return
        const error = e instanceof ApiError ? e : new ApiError(0, 'UNKNOWN', 'Erro inesperado.')
        setState({ data: null, error, loading: false, key })
      })
    return () => { ativo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as dependências vêm do chamador
  }, [key])

  // Enquanto a chave nova não carregou, mostra "carregando" em vez dos dados antigos.
  if (state.key !== key) return { data: null, error: null, loading: true }
  return { data: state.data, error: state.error, loading: state.loading }
}
