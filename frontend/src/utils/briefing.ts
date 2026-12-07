import type { BriefingStatus } from '../types/briefing'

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
