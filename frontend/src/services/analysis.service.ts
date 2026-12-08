import type { AnalysisDetail, AnalysisState, AnalysisSummary, Correction, Decision, ItemReview } from '../types/analysis'
import { apiRequest } from './api'

const base = (id: string) => `/briefings/${encodeURIComponent(id)}`

export const fetchAnalyses = (id: string) => apiRequest<{ state: AnalysisState; analyses: AnalysisSummary[] }>(`${base(id)}/analyses`)
export const startAnalysis = (id: string) => apiRequest<AnalysisSummary>(`${base(id)}/analyses`, { method: 'POST', json: {} })
export const fetchAnalysis = (id: string, analysisId: string) => apiRequest<AnalysisDetail>(`${base(id)}/analyses/${analysisId}`)
export const reviewItem = (id: string, analysisId: string, itemId: string, body: { decision?: Decision; edits?: Record<string, string>; note?: string }) =>
  apiRequest<{ itemId: string; review: ItemReview }>(`${base(id)}/analyses/${analysisId}/items/${itemId}`, { method: 'PATCH', json: body })
export const setReviewStatus = (id: string, analysisId: string, reviewed: boolean, generalNote?: string) =>
  apiRequest<AnalysisSummary>(`${base(id)}/analyses/${analysisId}/review`, { method: 'PUT', json: { reviewed, ...(generalNote !== undefined ? { generalNote } : {}) } })
export const fetchCorrections = (id: string) => apiRequest<Correction[]>(`${base(id)}/corrections`)
export const addCorrection = (id: string, body: { questionKey?: string; text: string }) => apiRequest<Correction>(`${base(id)}/corrections`, { method: 'POST', json: body })
