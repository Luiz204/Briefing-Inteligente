import { useState } from 'react'
import type { PublicLink } from '../types/briefing'
import { formatDate } from '../utils/briefing'

/** Mostra o link público recém-gerado, com botão de copiar. O link só aparece aqui: o sistema guarda apenas o hash. */
export function CopyLink({ link }: { link: PublicLink }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link.url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      const campo = document.getElementById('link-publico') as HTMLInputElement | null
      campo?.select()
    }
  }

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
      <p className="font-medium text-emerald-950">Link do cliente</p>
      <p className="mt-1 text-sm text-emerald-900">
        Copie e envie agora. Por segurança, o sistema não guarda o link e não conseguirá mostrá-lo de novo; se perder, gere um novo.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          id="link-publico"
          readOnly
          value={link.url}
          aria-label="Link público"
          onFocus={(e) => e.currentTarget.select()}
          className="min-h-11 flex-1 rounded-lg border border-emerald-300 bg-white px-3 font-mono text-sm"
        />
        <button type="button" onClick={copiar} className="min-h-11 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white hover:bg-emerald-800">
          {copiado ? 'Copiado!' : 'Copiar link'}
        </button>
      </div>
      <p className="mt-2 text-xs text-emerald-900">{link.expiresAt ? `Válido até ${formatDate(link.expiresAt, true)}.` : 'Sem prazo de validade.'}</p>
    </div>
  )
}
