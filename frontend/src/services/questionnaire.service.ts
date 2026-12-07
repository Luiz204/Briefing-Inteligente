import type { Questionnaire, QuestionnaireSummary, Segment } from '../types/questionnaire'
import { apiRequest } from './api'

export const fetchSegments = () => apiRequest<Segment[]>('/segments')
export const fetchQuestionnaires = () => apiRequest<QuestionnaireSummary[]>('/questionnaires')
export const fetchQuestionnaire = (slug: string) => apiRequest<Questionnaire>(`/questionnaires/${encodeURIComponent(slug)}`)
