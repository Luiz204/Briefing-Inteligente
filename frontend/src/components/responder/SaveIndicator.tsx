import type { SaveState } from '../../hooks/useBriefingForm'

/** Situação do salvamento automático, em linguagem simples. */
export function SaveIndicator({ save }: { save: SaveState }) {
  let texto = ''
  let cor = 'text-slate-500'
  switch (save.state) {
    case 'pending':
    case 'saving':
      texto = 'Salvando...'
      break
    case 'saved':
      texto = `Salvo às ${new Date(save.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
      break
    case 'error':
      texto = save.offline
        ? 'Sem conexão. Suas respostas continuam aqui e serão salvas quando a internet voltar.'
        : 'Não foi possível salvar agora. Suas respostas continuam aqui; tentaremos de novo.'
      cor = 'text-amber-800'
      break
    default:
      return <span aria-live="polite" className="text-sm" />
  }
  return <span aria-live="polite" role="status" className={`text-sm ${cor}`}>{texto}</span>
}
