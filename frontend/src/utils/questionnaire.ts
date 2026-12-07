// Textos de exibição dos questionários: rótulos dos tipos e regras condicionais em português.
import type { Condition, Question, QuestionType, SimpleCondition } from '../types/questionnaire'

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SHORT_TEXT: 'Texto curto',
  LONG_TEXT: 'Texto longo',
  NUMBER: 'Número',
  CURRENCY: 'Moeda (R$)',
  BOOLEAN: 'Sim ou não',
  SINGLE_CHOICE: 'Seleção única',
  MULTIPLE_CHOICE: 'Seleção múltipla',
  DATE: 'Data',
  EMAIL: 'E-mail',
  PHONE: 'Telefone',
}

/** Uma condição simples já traduzida: pergunta referida, operador e valor legíveis. */
export interface ConditionPart {
  questionKey: string
  questionTitle: string
  operator: string
  value: string
}

export interface ConditionDescription {
  joiner: 'e' | 'ou' | null
  parts: ConditionPart[]
}

function valorLegivel(c: SimpleCondition, ref: Question | undefined): string {
  if (typeof c.value === 'boolean') return c.value ? 'Sim' : 'Não'
  if (typeof c.value === 'string') return ref?.options?.find((o) => o.value === c.value)?.label ?? c.value
  return String(c.value)
}

const OPERADORES: Record<SimpleCondition['operator'], string> = {
  equals: 'for',
  notEquals: 'não for',
  includes: 'incluir',
}

/** Descreve a regra usando os títulos e rótulos das perguntas (busca por chave em `questions`). */
export function describeCondition(condition: Condition, questions: ReadonlyMap<string, Question>): ConditionDescription {
  const simples = 'all' in condition ? condition.all : 'any' in condition ? condition.any : [condition]
  const joiner = 'all' in condition ? 'e' : 'any' in condition ? 'ou' : null
  return {
    joiner,
    parts: simples.map((c) => {
      const ref = questions.get(c.question)
      return { questionKey: c.question, questionTitle: ref?.title ?? c.question, operator: OPERADORES[c.operator], value: valorLegivel(c, ref) }
    }),
  }
}
