export type BriefingStatus = 'CREATED' | 'IN_PROGRESS' | 'SUBMITTED' | 'EXPIRED'
export type LinkState = 'valid' | 'expired' | 'submitted'

export interface BriefingSummary {
  id: string
  clientName: string
  companyName: string
  segment: { slug: string; name: string } | null
  status: BriefingStatus
  linkState: LinkState
  linkExpiresAt: string | null
  createdAt: string
  submittedAt: string | null
  /** Situação da análise por IA (só na lista). */
  analysisState?: import('./analysis').AnalysisState
}

export interface BriefingDetail extends BriefingSummary {
  email: string | null
  phone: string | null
  startedAt: string | null
  answeredQuestions: number
  questionnaire: {
    contentHash: string
    createdAt: string
    questionnaires: { slug: string; title: string; kind: 'UNIVERSAL' | 'SEGMENT'; version: number; sections: number; questions: number; required: number }[]
  }
}

export interface PublicLink {
  url: string
  expiresAt: string | null
}

export interface BriefingWithLink {
  briefing: BriefingDetail
  publicLink: PublicLink
}

export interface NewBriefingInput {
  clientName: string
  companyName: string
  email?: string
  phone?: string
  segmentSlug: string
}

/* ---------- Revisão das respostas (GET /api/briefings/:id/answers) ---------- */
export type AnswerFlag = 'REQUIRED_UNANSWERED' | 'OPTIONAL_UNANSWERED' | 'BRIEF_TEXT' | 'UNSURE' | 'OTHER_SELECTED' | 'INVALID_VALUE'

export interface AnswerItem {
  key: string
  title: string
  description: string | null
  type: import('./questionnaire').QuestionType
  required: boolean
  options: import('./questionnaire').QuestionOption[] | null
  showIf: import('./questionnaire').Condition | null
  shown: boolean
  answer: unknown
  flags: AnswerFlag[]
}

export interface AnswerSection {
  id: string
  part: 'UNIVERSAL' | 'SEGMENT'
  questionnaireTitle: string
  key: string
  title: string
  description: string | null
  shown: boolean
  questions: AnswerItem[]
}

export interface BriefingAnswers {
  briefing: {
    id: string
    clientName: string
    companyName: string
    email: string | null
    phone: string | null
    segment: { slug: string; name: string }
    status: BriefingStatus
    createdAt: string
    startedAt: string | null
    submittedAt: string | null
  }
  snapshot: BriefingDetail['questionnaire']
  sections: AnswerSection[]
  summary: { shown: number; answered: number; unansweredRequired: number; unansweredOptional: number; notShown: number; attention: number }
  integrity: { consistent: boolean; issues: { question: string; code: string; message: string }[] }
}
