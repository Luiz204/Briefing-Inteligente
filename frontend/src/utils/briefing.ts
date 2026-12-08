import type { AnswerFlag, BriefingStatus } from '../types/briefing'

export const STATUS_LABELS: Record<BriefingStatus, string> = {
  CREATED: 'Aguardando o cliente',
  IN_PROGRESS: 'Em preenchimento',
  SUBMITTED: 'Respostas enviadas',
  EXPIRED: 'Link expirado',
}

export const STATUS_TONES: Record<BriefingStatus, 'neutro' | 'azul' | 'verde' | 'vermelho'> = {
  CREATED: 'neutro',
  IN_PROGRESS: 'azul',
  SUBMITTED: 'verde',
  EXPIRED: 'vermelho',
}

export function formatDate(iso: string | null, withTime = false): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('pt-BR', withTime ? { dateStyle: 'short', timeStyle: 'short' } : { dateStyle: 'short' })
}

/** Situações objetivas sinalizadas na revisão (nunca um julgamento sobre a resposta). */
export const FLAG_LABELS: Record<Exclude<AnswerFlag, 'OPTIONAL_UNANSWERED'>, string> = {
  REQUIRED_UNANSWERED: 'Obrigatória sem resposta',
  BRIEF_TEXT: 'Resposta breve: pode valer pedir mais detalhes',
  UNSURE: 'O cliente não soube informar: confirmar',
  OTHER_SELECTED: 'Marcou "Outro": pode valer pedir detalhes',
  INVALID_VALUE: 'Valor fora do formato esperado',
}

/** Filtros da lista: situação do envio e, para os enviados, situação da análise. */
type ParaFiltro = { status: BriefingStatus; analysisState?: string }
export const LIST_FILTERS = {
  todos: { rotulo: 'Todos', aceita: () => true },
  analisar: { rotulo: 'Aguardando análise', aceita: (b: ParaFiltro) => b.status === 'SUBMITTED' && (b.analysisState ?? 'NOT_ANALYZED') !== 'COMPLETED' && b.analysisState !== 'REVIEWED' && b.analysisState !== 'PROCESSING' },
  revisar: { rotulo: 'Análise para revisar', aceita: (b: ParaFiltro) => b.status === 'SUBMITTED' && (b.analysisState === 'COMPLETED' || b.analysisState === 'PROCESSING') },
  revisados: { rotulo: 'Revisados', aceita: (b: ParaFiltro) => b.analysisState === 'REVIEWED' },
  preenchendo: { rotulo: 'Em preenchimento', aceita: (b: ParaFiltro) => b.status === 'IN_PROGRESS' },
  aguardando: { rotulo: 'Aguardando o cliente', aceita: (b: ParaFiltro) => b.status === 'CREATED' },
  expirados: { rotulo: 'Expirados', aceita: (b: ParaFiltro) => b.status === 'EXPIRED' },
} as const
export type ListFilter = keyof typeof LIST_FILTERS
