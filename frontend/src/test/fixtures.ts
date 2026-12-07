import type { Question, Questionnaire, Segment } from '../types/questionnaire'

const p = (q: Partial<Question> & Pick<Question, 'key' | 'title' | 'type'>): Question => ({
  description: null, required: false, order: 1, options: null, showIf: null, ...q,
})

export const UNIVERSAL: Questionnaire = {
  slug: 'universal', title: 'Questionário universal', description: 'Comum a todos.', kind: 'UNIVERSAL', version: 1, segment: null,
  stats: { sections: 1, questions: 2, required: 1, conditional: 0 },
  sections: [{
    key: 'identificacao', title: 'Identificação do negócio', description: null, order: 1,
    questions: [
      p({ key: 'geral.nome_negocio', title: 'Qual é o nome do seu negócio?', type: 'SHORT_TEXT', required: true }),
      p({ key: 'geral.ferramentas', title: 'O que usam hoje?', type: 'MULTIPLE_CHOICE', order: 2, options: [{ value: 'sistema', label: 'Um sistema contratado' }, { value: 'papel', label: 'Papel' }] }),
    ],
  }],
}

export const COMERCIO: Questionnaire = {
  slug: 'comercio', title: 'Comércio', description: null, kind: 'SEGMENT', version: 1, segment: { slug: 'comercio', name: 'Comércio' },
  stats: { sections: 1, questions: 4, required: 2, conditional: 3 },
  sections: [{
    key: 'fiscal', title: 'Emissão fiscal', description: null, order: 1,
    questions: [
      p({ key: 'comercio.emite', title: 'Sua empresa precisa emitir documentos fiscais?', type: 'SINGLE_CHOICE', required: true, options: [{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }] }),
      p({ key: 'comercio.tipo_doc', title: 'Quais documentos fiscais?', type: 'MULTIPLE_CHOICE', required: true, order: 2, options: [{ value: 'nfe', label: 'NF-e' }, { value: 'nfce', label: 'NFC-e' }], showIf: { question: 'comercio.emite', operator: 'equals', value: 'sim' } }),
      p({ key: 'comercio.sistema', title: 'Qual sistema?', type: 'SHORT_TEXT', order: 3, showIf: { question: 'geral.ferramentas', operator: 'includes', value: 'sistema' } }),
      p({ key: 'comercio.alerta', title: 'Quer alertas?', type: 'BOOLEAN', order: 4, showIf: { all: [{ question: 'comercio.emite', operator: 'notEquals', value: 'nao' }, { question: 'geral.ferramentas', operator: 'includes', value: 'papel' }] } }),
    ],
  }],
}

export const SEGMENTOS: Segment[] = [
  { slug: 'comercio', name: 'Comércio', description: 'Lojas.', questionnaire: { ...COMERCIO, sections: undefined } as never },
  { slug: 'outros', name: 'Outros', description: null, questionnaire: null },
]
