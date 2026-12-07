import type { BriefingAnswers, BriefingDetail, BriefingSummary, BriefingWithLink, NewBriefingInput } from '../types/briefing'
import { apiRequest } from './api'

export const fetchBriefings = () => apiRequest<BriefingSummary[]>('/briefings')
export const fetchBriefing = (id: string) => apiRequest<BriefingDetail>(`/briefings/${encodeURIComponent(id)}`)
export const createBriefing = (input: NewBriefingInput) => apiRequest<BriefingWithLink>('/briefings', { method: 'POST', json: input })
export const regenerateLink = (id: string, reopen = false) =>
  apiRequest<BriefingWithLink>(`/briefings/${encodeURIComponent(id)}/link`, { method: 'POST', json: { reopen } })
export const fetchBriefingAnswers = (id: string) => apiRequest<BriefingAnswers>(`/briefings/${encodeURIComponent(id)}/answers`)
