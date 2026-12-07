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

/** Enviado = aguardando análise (a análise por IA entra numa próxima etapa). */
export const LIST_FILTERS = {
  todos: { rotulo: 'Todos', aceita: () => true },
  enviados: { rotulo: 'Aguardando análise', aceita: (s: BriefingStatus) => s === 'SUBMITTED' },
  preenchendo: { rotulo: 'Em preenchimento', aceita: (s: BriefingStatus) => s === 'IN_PROGRESS' },
  aguardando: { rotulo: 'Aguardando o cliente', aceita: (s: BriefingStatus) => s === 'CREATED' },
  expirados: { rotulo: 'Expirados', aceita: (s: BriefingStatus) => s === 'EXPIRED' },
} as const
export type ListFilter = keyof typeof LIST_FILTERS
