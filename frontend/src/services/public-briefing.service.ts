// Acesso do cliente pelo link: o token vem do fragmento da URL (#t=...) e vai à API no cabeçalho Authorization.
import type { Question } from '../types/questionnaire'
import { apiRequest } from './api'

export interface PublicBriefing {
  briefing: { clientName: string; companyName: string; segment: string; status: string; linkExpiresAt: string | null }
  questionnaires: { title: string; kind: 'UNIVERSAL' | 'SEGMENT'; sections: { key: string; title: string; description: string | null; order: number; questions: Question[] }[] }[]
  answers: Record<string, unknown>
}

/** Lê o token do fragmento (#t=...). O fragmento nunca é enviado ao servidor que entrega a página. */
export function tokenFromHash(hash: string): string | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('t')
  return t && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null
}

export const openPublicBriefing = (token: string) =>
  apiRequest<PublicBriefing>('/public/briefing', { headers: { Authorization: `Bearer ${token}` } })
