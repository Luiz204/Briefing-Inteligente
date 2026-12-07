// Formatos da API de questionários (espelham backend/src/services/questionnaire.types.ts).
export type QuestionType =
  | 'SHORT_TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'CURRENCY'
  | 'BOOLEAN'
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'DATE'
  | 'EMAIL'
  | 'PHONE'

export interface QuestionOption {
  value: string
  label: string
}

export type SimpleCondition =
  | { question: string; operator: 'equals' | 'notEquals'; value: string | number | boolean }
  | { question: string; operator: 'includes'; value: string }

export type Condition = SimpleCondition | { all: SimpleCondition[] } | { any: SimpleCondition[] }

export interface Question {
  key: string
  title: string
  description: string | null
  type: QuestionType
  required: boolean
  order: number
  options: QuestionOption[] | null
  showIf: Condition | null
}

export interface Section {
  key: string
  title: string
  description: string | null
  order: number
  questions: Question[]
}

export interface QuestionnaireStats {
  sections: number
  questions: number
  required: number
  conditional: number
}

export interface QuestionnaireSummary {
  slug: string
  title: string
  description: string | null
  kind: 'UNIVERSAL' | 'SEGMENT'
  version: number
  segment: { slug: string; name: string } | null
  stats: QuestionnaireStats
}

export interface Questionnaire extends QuestionnaireSummary {
  sections: Section[]
}

export interface Segment {
  slug: string
  name: string
  description: string | null
  questionnaire: QuestionnaireSummary | null
}
