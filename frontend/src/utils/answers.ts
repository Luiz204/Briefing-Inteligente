// Formatação das respostas para exibição (revisão) e conversão de valores digitados.
import type { Question } from '../types/questionnaire'

const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatAnswer(q: Pick<Question, 'type' | 'options'>, v: unknown): string {
  if (v === undefined || v === null || v === '') return ''
  switch (q.type) {
    case 'BOOLEAN':
      return v === true ? 'Sim' : v === false ? 'Não' : String(v)
    case 'SINGLE_CHOICE':
      return q.options?.find((o) => o.value === v)?.label ?? String(v)
    case 'MULTIPLE_CHOICE':
      return Array.isArray(v) ? v.map((x) => q.options?.find((o) => o.value === x)?.label ?? String(x)).join(', ') : String(v)
    case 'CURRENCY':
      return typeof v === 'number' ? BRL.format(v) : String(v)
    case 'NUMBER':
      return typeof v === 'number' ? v.toLocaleString('pt-BR') : String(v)
    case 'DATE': {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v))
      return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v)
    }
    default:
      return String(v)
  }
}

/** "1.234,56" ou "1234.56" -> 1234.56; vazio -> undefined; texto que não é número fica como está (o backend acusa). */
export function parseCurrency(texto: string): number | string | undefined {
  const t = texto.replace(/[R$\s]/g, '')
  if (!t) return undefined
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normal)
  return /^\d+(\.\d+)?$/.test(normal) && Number.isFinite(n) ? n : texto
}

export function currencyToText(v: unknown): string {
  return typeof v === 'number' ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : typeof v === 'string' ? v : ''
}

/** "12" -> 12; vazio -> undefined; texto inválido fica como está (o backend acusa). */
export function parseNumber(texto: string): number | string | undefined {
  const t = texto.trim()
  if (!t) return undefined
  const normal = t.replace(/\./g, '').replace(',', '.')
  const n = Number(normal)
  return /^-?\d+(\.\d+)?$/.test(normal) && Number.isFinite(n) ? n : t
}

/** Estimativa de tempo: cerca de 20 segundos por pergunta, arredondado para 5 minutos. */
export function estimateMinutes(perguntas: number): number {
  return Math.max(5, Math.ceil((perguntas * 20) / 60 / 5) * 5)
}
