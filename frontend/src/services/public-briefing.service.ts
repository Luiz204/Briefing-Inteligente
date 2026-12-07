// Acesso do cliente pelo link. O token vem do fragmento da URL (#t=...) e vai à API sempre no cabeçalho
// Authorization, nunca na URL. Visibilidade e validação das respostas vêm do motor do backend.
import type { Question } from '../types/questionnaire'
import { apiRequest } from './api'

export type Answers = Record<string, unknown>

export interface AnswerError {
  question: string
  code: 'REQUIRED' | 'INVALID_VALUE' | 'UNKNOWN_QUESTION'
  message: string
}

export interface Evaluation {
  visibleQuestions: string[]
  requiredQuestions: string[]
  ignored: string[]
  errors: AnswerError[]
}

export interface PublicSection {
  key: string
  title: string
  description: string | null
  order: number
  questions: Question[]
}

export interface PublicBriefing {
  briefing: { clientName: string; companyName: string; segment: string; status: string; linkExpiresAt: string | null }
  questionnaires: { title: string; kind: 'UNIVERSAL' | 'SEGMENT'; sections: PublicSection[] }[]
  answers: Answers
  evaluation: { visibleQuestions: string[]; requiredQuestions: string[] }
}

export interface DraftResult extends Evaluation {
  status: string
  savedAt: string
  savedAnswers: number
}

/** Lê o token do fragmento (#t=...). O fragmento nunca é enviado ao servidor que entrega a página. */
export function tokenFromHash(hash: string): string | null {
  const t = new URLSearchParams(hash.replace(/^#/, '')).get('t')
  return t && /^[A-Za-z0-9_-]{43}$/.test(t) ? t : null
}

const comToken = (token: string) => ({ Authorization: `Bearer ${token}` })

export const openPublicBriefing = (token: string) => apiRequest<PublicBriefing>('/public/briefing', { headers: comToken(token) })

export const evaluateAnswers = (token: string, answers: Answers) =>
  apiRequest<Evaluation>('/public/briefing/evaluate', { method: 'POST', headers: comToken(token), json: { answers } })

export const saveDraft = (token: string, answers: Answers) =>
  apiRequest<DraftResult>('/public/briefing/draft', { method: 'PUT', headers: comToken(token), json: { answers } })

export const submitAnswers = (token: string, answers: Answers) =>
  apiRequest<{ status: 'SUBMITTED'; submittedAt: string }>('/public/briefing/submit', { method: 'POST', headers: comToken(token), json: { answers } })
