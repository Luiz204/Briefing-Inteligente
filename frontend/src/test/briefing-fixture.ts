// Questionário pequeno para os testes do formulário do cliente, cobrindo os 10 tipos e regras condicionais.
// `avaliarFalso` faz o papel do motor do BACKEND nos testes (o componente não contém regras).
import type { AnswerError, PublicBriefing } from '../services/public-briefing.service'
import type { Question } from '../types/questionnaire'

const p = (q: Partial<Question> & Pick<Question, 'key' | 'title' | 'type'>, order: number): Question => ({
  description: null, required: false, options: null, showIf: null, order, ...q,
})

export const TOKEN = 'T'.repeat(43)

export const SNAPSHOT: PublicBriefing['questionnaires'] = [
  {
    title: 'Questionário universal',
    kind: 'UNIVERSAL',
    sections: [
      {
        key: 'identificacao', title: 'Identificação do negócio', description: null, order: 1,
        questions: [
          p({ key: 'geral.nome', title: 'Qual é o nome do seu negócio?', type: 'SHORT_TEXT', required: true }, 1),
          p({ key: 'geral.descricao', title: 'O que a sua empresa faz?', type: 'LONG_TEXT', description: 'Conte em poucas palavras.' }, 2),
          p({ key: 'geral.email', title: 'E-mail para contato', type: 'EMAIL', required: true }, 3),
          p({ key: 'geral.telefone', title: 'Telefone', type: 'PHONE' }, 4),
        ],
      },
      {
        key: 'funcionamento', title: 'Funcionamento da empresa', description: null, order: 2,
        questions: [
          p({ key: 'geral.qtd', title: 'Quantas pessoas trabalham?', type: 'NUMBER' }, 1),
          p({ key: 'geral.investimento', title: 'Valor previsto', type: 'CURRENCY' }, 2),
          p({ key: 'geral.data', title: 'Data limite', type: 'DATE' }, 3),
          p({ key: 'geral.canais', title: 'Como os clientes chegam?', type: 'MULTIPLE_CHOICE', options: [{ value: 'presencial', label: 'Presencialmente' }, { value: 'whatsapp', label: 'WhatsApp' }] }, 4),
        ],
      },
    ],
  },
  {
    title: 'Comércio',
    kind: 'SEGMENT',
    sections: [
      {
        key: 'estoque', title: 'Controle de estoque', description: null, order: 1,
        questions: [
          p({ key: 'com.estoque', title: 'Sua empresa trabalha com controle de estoque?', type: 'BOOLEAN', required: true }, 1),
          p({ key: 'com.movimentacoes', title: 'Como as mercadorias entram e saem?', type: 'MULTIPLE_CHOICE', required: true, options: [{ value: 'compra', label: 'Compra' }, { value: 'venda', label: 'Venda' }], showIf: { question: 'com.estoque', operator: 'equals', value: true } }, 2),
          p({ key: 'com.minimo', title: 'Precisa de estoque mínimo?', type: 'BOOLEAN', showIf: { question: 'com.estoque', operator: 'equals', value: true } }, 3),
        ],
      },
      {
        key: 'loja', title: 'Atendimento na loja', description: 'Aparece para quem atende presencialmente.', order: 2,
        questions: [p({ key: 'com.balcoes', title: 'Quantos balcões de atendimento?', type: 'NUMBER', required: true, showIf: { question: 'geral.canais', operator: 'includes', value: 'presencial' } }, 1)],
      },
      {
        key: 'fiscal', title: 'Emissão fiscal', description: null, order: 3,
        questions: [p({ key: 'com.fiscal', title: 'Precisa emitir documentos fiscais?', type: 'SINGLE_CHOICE', required: true, options: [{ value: 'sim', label: 'Sim' }, { value: 'nao', label: 'Não' }] }, 1)],
      },
    ],
  },
]

const TODAS = SNAPSHOT.flatMap((q) => q.sections.flatMap((s) => s.questions))
const preenchida = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)

/** Dublê do motor do backend para os testes: visibilidade, obrigatórias e alguns erros de valor. */
export function avaliarFalso(answers: Record<string, unknown>) {
  const visiveis = TODAS.filter((q) => {
    const c = q.showIf
    if (!c || 'all' in c || 'any' in c) return true
    const v = answers[c.question]
    return c.operator === 'includes' ? Array.isArray(v) && v.includes(c.value) : v === c.value
  }).map((q) => q.key)
  const errors = TODAS.filter((q) => visiveis.includes(q.key)).flatMap((q): AnswerError[] => {
    const v = answers[q.key]
    if (q.required && !preenchida(v)) return [{ question: q.key, code: 'REQUIRED', message: 'resposta obrigatória' }]
    if (q.type === 'EMAIL' && preenchida(v) && !/^\S+@\S+\.\S+$/.test(String(v))) return [{ question: q.key, code: 'INVALID_VALUE', message: 'e-mail inválido' }]
    return []
  })
  return {
    visibleQuestions: visiveis,
    requiredQuestions: TODAS.filter((q) => q.required && visiveis.includes(q.key)).map((q) => q.key),
    ignored: Object.keys(answers).filter((k) => !visiveis.includes(k)),
    errors,
  }
}

export function briefingPublico(answers: Record<string, unknown> = {}): PublicBriefing {
  const ev = avaliarFalso(answers)
  return {
    briefing: { clientName: 'Ana Souza', companyName: 'Mercadinho da Ana', segment: 'Comércio', status: 'CREATED', linkExpiresAt: null },
    questionnaires: SNAPSHOT,
    answers,
    evaluation: { visibleQuestions: ev.visibleQuestions, requiredQuestions: ev.requiredQuestions },
  }
}
