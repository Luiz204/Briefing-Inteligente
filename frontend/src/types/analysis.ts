// Formatos da API de análise de requisitos (espelham backend/src/schemas/analysis.schema.ts).
export type Classification = 'CONFIRMED' | 'INFERRED' | 'SUGGESTED' | 'PENDING'
export type Priority = 'HIGH' | 'MEDIUM' | 'LOW'
export type AnalysisState = 'NOT_ANALYZED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEWED'
export type Decision = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface Source { questionKey: string; excerpt: string }
export interface Statement { text: string; classification: Classification; sources: Source[] }

interface Origem { classification: Classification; sources: Source[] }
export interface FunctionalRequirement extends Origem { id: string; name: string; description: string; rationale: string; priority: Priority; priorityRationale: string }
export interface NonFunctionalRequirement extends Origem { id: string; category: string; name: string; description: string; rationale: string }
export interface BusinessRule extends Origem { id: string; category: string; description: string }
export interface Integration extends Origem { id: string; name: string; kind: string; purpose: string; toConfirm: string[] }
export interface SystemModule { id: string; name: string; objective: string; features: string[]; relatedRequirements: string[]; rationale: string; priority: Priority; priorityRationale: string; classification: Classification }
export interface Risk extends Origem { id: string; type: string; description: string; impact: string }
export interface PendingItem { id: string; question: string; reason: string; dependsOn: string[]; priority: Priority }
export interface FollowUpQuestion { id: string; question: string; gap: string; relatedIds: string[] }

export interface AnalysisResult {
  executiveSummary: { companyName: string; segment: string; businessDescription: Statement; mainObjective: Statement; mainProblems: Statement[]; expectedOutcome: Statement }
  diagnosis: { currentOperation: Statement[]; manualProcesses: Statement[]; reportedDifficulties: Statement[]; automationOpportunities: Statement[]; priorityNeeds: Statement[] }
  functionalRequirements: FunctionalRequirement[]
  nonFunctionalRequirements: NonFunctionalRequirement[]
  businessRules: BusinessRule[]
  integrations: Integration[]
  modules: SystemModule[]
  risks: Risk[]
  pendingItems: PendingItem[]
  followUpQuestions: FollowUpQuestion[]
}

export interface ItemReview { decision: Decision; edits: Record<string, string>; note?: string; updatedAt: string; updatedBy?: string }
export interface AnalysisReview { items: Record<string, ItemReview>; generalNote?: string }

export interface AnalysisSummary {
  id: string
  version: number
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED'
  state: AnalysisState
  provider: string
  model: string
  startedAt: string
  completedAt: string | null
  reviewedAt: string | null
  errorCode: string | null
  errorMessage: string | null
}

export interface AnalysisDetail extends AnalysisSummary {
  result: AnalysisResult | null
  review: AnalysisReview
  validationWarnings: { item: string; issue: string; detail: string }[]
  sourceTitles: Record<string, string>
}

export interface Correction { id: string; questionKey: string | null; text: string; createdAt: string; createdBy: string | null; sourceKey: string }
