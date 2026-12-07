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
