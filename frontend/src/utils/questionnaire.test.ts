import { describe, expect, it } from 'vitest'
import { COMERCIO, UNIVERSAL } from '../test/fixtures'
import type { Question } from '../types/questionnaire'
import { describeCondition, QUESTION_TYPE_LABELS } from './questionnaire'

const lookup = new Map<string, Question>([...UNIVERSAL.sections, ...COMERCIO.sections].flatMap((s) => s.questions.map((q) => [q.key, q] as const)))

describe('describeCondition', () => {
  it('traduz igualdade usando o título da pergunta e o rótulo da opção', () => {
    expect(describeCondition({ question: 'comercio.emite', operator: 'equals', value: 'sim' }, lookup)).toEqual({
      joiner: null,
      parts: [{ questionKey: 'comercio.emite', questionTitle: 'Sua empresa precisa emitir documentos fiscais?', operator: 'for', value: 'Sim' }],
    })
  })

  it('traduz sim/não, includes, notEquals e combinações com "e"/"ou"', () => {
    expect(describeCondition({ question: 'x.bool', operator: 'equals', value: false }, lookup).parts[0]).toMatchObject({ questionTitle: 'x.bool', value: 'Não' })
    const r = describeCondition(COMERCIO.sections[0]!.questions[3]!.showIf!, lookup)
    expect(r.joiner).toBe('e')
    expect(r.parts.map((p) => `${p.operator} ${p.value}`)).toEqual(['não for Não', 'incluir Papel'])
    expect(describeCondition({ any: [{ question: 'comercio.emite', operator: 'equals', value: 'sim' }, { question: 'comercio.emite', operator: 'equals', value: 'nao' }] }, lookup).joiner).toBe('ou')
  })

  it('tem rótulo em português para os 10 tipos', () => {
    expect(Object.keys(QUESTION_TYPE_LABELS)).toHaveLength(10)
  })
})
