// Motor de questionários: funções puras, sem banco nem HTTP.
// - validateDefinitions: confere os questionários (tipos, opções, chaves e regras condicionais) antes de gravar.
// - evaluateVisibility: decide quais perguntas aparecem a partir das respostas.
// - validateAnswers: valida as respostas (tipo, opções, obrigatoriedade) considerando só as perguntas visíveis.
import { z } from "zod";
import {
  CHOICE_TYPES,
  questionnaireDefinitionSchema,
  type Answers,
  type Condition,
  type QuestionnaireDefinition,
  type QuestionnaireDefinitionInput,
  type QuestionOption,
  type QuestionType,
  type SimpleCondition,
} from "../schemas/questionnaire.schema.js";

/** Pergunta no formato usado pelo motor (vinda do arquivo de definição ou do banco). */
export interface EngineQuestion {
  key: string;
  title: string;
  type: QuestionType;
  required: boolean;
  options?: QuestionOption[] | undefined;
  showIf?: Condition | undefined;
}

/* ============================== Definições ============================== */

export class QuestionnaireDefinitionError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Questionário inválido:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.name = "QuestionnaireDefinitionError";
    this.problems = problems;
  }
}

export function simpleConditions(condition: Condition): SimpleCondition[] {
  if ("all" in condition) return condition.all;
  if ("any" in condition) return condition.any;
  return [condition];
}

function checkCondition(
  owner: string,
  condition: Condition,
  earlier: Map<string, EngineQuestion>,
  problems: string[],
): void {
  for (const c of simpleConditions(condition)) {
    const ref = earlier.get(c.question);
    if (!ref) {
      problems.push(`${owner}: a regra usa "${c.question}", que não existe antes desta pergunta`);
      continue;
    }
    const isChoice = ref.type === "SINGLE_CHOICE" || ref.type === "MULTIPLE_CHOICE";
    if (c.operator === "includes" && ref.type !== "MULTIPLE_CHOICE") {
      problems.push(`${owner}: "includes" só vale para seleção múltipla ("${c.question}" é ${ref.type})`);
    }
    if (c.operator !== "includes" && ref.type === "MULTIPLE_CHOICE") {
      problems.push(`${owner}: para seleção múltipla ("${c.question}") use "includes"`);
    }
    if (isChoice && typeof c.value === "string" && !ref.options?.some((o) => o.value === c.value)) {
      problems.push(`${owner}: "${c.value}" não é opção de "${c.question}"`);
    }
    if (ref.type === "BOOLEAN" && typeof c.value !== "boolean") {
      problems.push(`${owner}: "${c.question}" é sim/não; use true ou false na regra`);
    }
    if (isChoice && typeof c.value !== "string") {
      problems.push(`${owner}: compare "${c.question}" com o valor de uma opção (texto)`);
    }
  }
}

/**
 * Valida o questionário universal e os módulos de segmento.
 * As regras de um módulo podem usar perguntas do universal (que vem antes) e perguntas anteriores do próprio módulo;
 * exigir que a pergunta usada venha antes impede ciclos.
 */
export function validateDefinitions(
  inputs: QuestionnaireDefinitionInput[],
  segmentSlugs?: readonly string[],
): QuestionnaireDefinition[] {
  const problems: string[] = [];
  const parsed: QuestionnaireDefinition[] = [];

  for (const input of inputs) {
    const r = questionnaireDefinitionSchema.safeParse(input);
    if (!r.success) {
      for (const i of r.error.issues) problems.push(`${input.slug ?? "?"} > ${i.path.join(".")}: ${i.message}`);
    } else parsed.push(r.data);
  }
  if (problems.length) throw new QuestionnaireDefinitionError(problems);

  const universais = parsed.filter((q) => q.kind === "UNIVERSAL");
  if (universais.length !== 1) problems.push(`deve haver exatamente 1 questionário universal (há ${universais.length})`);

  const slugs = new Set<string>();
  const segmentosUsados = new Set<string>();
  const todasAsChaves = new Set<string>();

  for (const q of parsed) {
    if (slugs.has(q.slug)) problems.push(`slug de questionário repetido: ${q.slug}`);
    slugs.add(q.slug);
    if (q.kind === "SEGMENT") {
      if (!q.segmentSlug) problems.push(`${q.slug}: módulo de segmento sem segmentSlug`);
      else {
        if (segmentosUsados.has(q.segmentSlug)) problems.push(`${q.slug}: o segmento ${q.segmentSlug} já tem um módulo`);
        segmentosUsados.add(q.segmentSlug);
        if (segmentSlugs && !segmentSlugs.includes(q.segmentSlug)) problems.push(`${q.slug}: segmento ${q.segmentSlug} não cadastrado`);
      }
    } else if (q.segmentSlug) problems.push(`${q.slug}: o questionário universal não pertence a um segmento`);

    const secoes = new Set<string>();
    for (const s of q.sections) {
      if (secoes.has(s.key)) problems.push(`${q.slug}: seção repetida "${s.key}"`);
      secoes.add(s.key);
      for (const p of s.questions) {
        if (todasAsChaves.has(p.key)) problems.push(`pergunta repetida: ${p.key}`);
        todasAsChaves.add(p.key);
        const isChoice = CHOICE_TYPES.includes(p.type);
        if (isChoice) {
          const valores = (p.options ?? []).map((o) => o.value);
          if (valores.length < 2) problems.push(`${p.key}: seleção precisa de pelo menos 2 opções`);
          if (new Set(valores).size !== valores.length) problems.push(`${p.key}: opções com valor repetido`);
        } else if (p.options) problems.push(`${p.key}: o tipo ${p.type} não tem opções`);
      }
    }
  }

  // Regras condicionais, na ordem de exibição: universal primeiro, depois o módulo.
  const universal = universais[0];
  const base = new Map<string, EngineQuestion>();
  if (universal) {
    for (const s of universal.sections) for (const p of s.questions) {
      if (p.showIf) checkCondition(p.key, p.showIf, base, problems);
      base.set(p.key, p);
    }
  }
  for (const q of parsed.filter((x) => x.kind === "SEGMENT")) {
    const anteriores = new Map(base);
    for (const s of q.sections) for (const p of s.questions) {
      if (p.showIf) checkCondition(p.key, p.showIf, anteriores, problems);
      anteriores.set(p.key, p);
    }
  }

  if (problems.length) throw new QuestionnaireDefinitionError(problems);
  return parsed;
}

/* ============================== Respostas ============================== */

export function isAnswered(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
function dataValida(v: string): boolean {
  const m = DATA_ISO.exec(v);
  if (!m) return false;
  const [, a, mes, d] = m.map(Number);
  const dt = new Date(Date.UTC(a!, mes! - 1, d!));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === mes! - 1 && dt.getUTCDate() === d;
}

/** Schema Zod da resposta de uma pergunta, conforme o tipo. */
export function answerSchemaFor(q: EngineQuestion): z.ZodType {
  const valores = (q.options ?? []).map((o) => o.value);
  const opcao = z.string().refine((v) => valores.includes(v), { message: "opção inexistente nesta pergunta" });
  switch (q.type) {
    case "SHORT_TEXT":
      return z.string({ error: "deve ser texto" }).trim().min(1, "não pode ficar vazio").max(200, "use até 200 caracteres");
    case "LONG_TEXT":
      return z.string({ error: "deve ser texto" }).trim().min(1, "não pode ficar vazio").max(5000, "use até 5.000 caracteres");
    case "NUMBER":
      return z.number({ error: "deve ser um número" }).finite().min(0, "não pode ser negativo");
    case "CURRENCY":
      return z
        .number({ error: "deve ser um valor em reais" })
        .finite()
        .min(0, "não pode ser negativo")
        .refine((v) => Math.abs(Math.round(v * 100) - v * 100) < 1e-6, "use no máximo 2 casas decimais");
    case "BOOLEAN":
      return z.boolean({ error: "responda sim (true) ou não (false)" });
    case "SINGLE_CHOICE":
      return z.string({ error: "escolha uma opção" }).pipe(opcao);
    case "MULTIPLE_CHOICE":
      return z
        .array(opcao, { error: "envie a lista de opções marcadas" })
        .min(1, "marque pelo menos uma opção")
        .refine((l) => new Set(l).size === l.length, "opção marcada mais de uma vez");
    case "DATE":
      return z.string({ error: "deve ser uma data" }).refine(dataValida, "use uma data válida no formato AAAA-MM-DD");
    case "EMAIL":
      return z.string({ error: "deve ser texto" }).trim().pipe(z.email("e-mail inválido"));
    case "PHONE":
      return z
        .string({ error: "deve ser texto" })
        .trim()
        .refine((v) => /^\+?[\d\s().-]+$/.test(v) && /^(55)?\d{10,11}$/.test(v.replace(/\D/g, "")), "telefone inválido (DDD + número)");
  }
}

/* ============================== Regras condicionais ============================== */

function avaliarSimples(c: SimpleCondition, answers: Answers, visiveis: ReadonlySet<string>): boolean {
  // Pergunta usada pela regra ainda não respondida, ou escondida: a regra não é satisfeita.
  if (!visiveis.has(c.question)) return false;
  const v = answers[c.question];
  if (!isAnswered(v)) return false;
  switch (c.operator) {
    case "equals":
      return v === c.value;
    case "notEquals":
      return v !== c.value;
    case "includes":
      return Array.isArray(v) && v.includes(c.value);
  }
}

export function evaluateCondition(condition: Condition, answers: Answers, visiveis: ReadonlySet<string>): boolean {
  if ("all" in condition) return condition.all.every((c) => avaliarSimples(c, answers, visiveis));
  if ("any" in condition) return condition.any.some((c) => avaliarSimples(c, answers, visiveis));
  return avaliarSimples(condition, answers, visiveis);
}

/**
 * Perguntas visíveis, na ordem de exibição. Uma pergunta só aparece se a regra dela for satisfeita
 * por perguntas que também estão visíveis (esconder uma pergunta esconde as que dependem dela).
 */
export function evaluateVisibility(questions: readonly EngineQuestion[], answers: Answers): Set<string> {
  const visiveis = new Set<string>();
  for (const q of questions) {
    if (!q.showIf || evaluateCondition(q.showIf, answers, visiveis)) visiveis.add(q.key);
  }
  return visiveis;
}

export type AnswerErrorCode = "REQUIRED" | "INVALID_VALUE" | "UNKNOWN_QUESTION";
export interface AnswerError {
  question: string;
  code: AnswerErrorCode;
  message: string;
}
export interface AnswersValidation {
  valid: boolean;
  /** Chaves das perguntas visíveis com as respostas dadas. */
  visibleQuestions: string[];
  /** Perguntas visíveis e obrigatórias. */
  requiredQuestions: string[];
  /** Respostas válidas das perguntas visíveis (já normalizadas pelo Zod). */
  answers: Answers;
  /** Respostas de perguntas que ficaram escondidas pelas regras (descartadas). */
  ignored: string[];
  errors: AnswerError[];
}

export function validateAnswers(questions: readonly EngineQuestion[], rawAnswers: Answers): AnswersValidation {
  const porChave = new Map(questions.map((q) => [q.key, q]));
  const errors: AnswerError[] = [];
  const ignored: string[] = [];
  const answers: Answers = {};

  for (const chave of Object.keys(rawAnswers)) {
    if (!porChave.has(chave)) errors.push({ question: chave, code: "UNKNOWN_QUESTION", message: "pergunta inexistente neste questionário" });
  }

  // A visibilidade usa só respostas válidas: uma resposta inválida não libera perguntas condicionais.
  const validas: Answers = {};
  for (const q of questions) {
    const v = rawAnswers[q.key];
    if (!isAnswered(v)) continue;
    const r = answerSchemaFor(q).safeParse(v);
    if (r.success) validas[q.key] = r.data;
    else errors.push({ question: q.key, code: "INVALID_VALUE", message: r.error.issues[0]?.message ?? "resposta inválida" });
  }

  const visiveis = evaluateVisibility(questions, validas);
  for (const q of questions) {
    if (!visiveis.has(q.key)) {
      if (isAnswered(rawAnswers[q.key])) ignored.push(q.key);
      continue;
    }
    if (q.key in validas) answers[q.key] = validas[q.key];
    else if (q.required && !isAnswered(rawAnswers[q.key])) {
      errors.push({ question: q.key, code: "REQUIRED", message: "resposta obrigatória" });
    }
  }

  // Erros de valor em perguntas escondidas não contam.
  const erros = errors.filter((e) => e.code !== "INVALID_VALUE" || visiveis.has(e.question));
  return {
    valid: erros.length === 0,
    visibleQuestions: questions.filter((q) => visiveis.has(q.key)).map((q) => q.key),
    requiredQuestions: questions.filter((q) => visiveis.has(q.key) && q.required).map((q) => q.key),
    answers,
    ignored: ignored.filter((k) => !(k in answers)),
    errors: erros,
  };
}
