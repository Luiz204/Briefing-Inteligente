// Contexto enviado à IA, montado a partir do SNAPSHOT do briefing (nunca do questionário atual).
// Leva só o necessário para analisar processos e necessidades: sem tokens, hashes, ids internos, nome da pessoa,
// e-mail ou telefone de contato; dados pessoais escritos em textos livres são mascarados.
import { createHash } from "node:crypto";
import type { BriefingSnapshot } from "../../schemas/snapshot.schema.js";
import type { QuestionOption, QuestionType } from "../../schemas/questionnaire.schema.js";
import { buildAnswersView, type AnswerFlag } from "../briefing-answers.js";

/** Tipos de pergunta que só servem para contato: não vão para a análise. */
const TIPOS_DE_CONTATO: readonly QuestionType[] = ["EMAIL", "PHONE"];

export interface CorrectionInput {
  questionKey: string | null;
  text: string;
  createdAt: Date;
}

export interface AnalysisContext {
  negocio: { empresa: string; segmento: string };
  questionario: { versoes: { questionario: string; versao: number }[]; contentHash: string };
  secoes: {
    secao: string;
    parte: "Questionário universal" | "Módulo do segmento";
    perguntas: { chave: string; pergunta: string; tipo: QuestionType; obrigatoria: boolean; resposta: string | null; sinais: AnswerFlag[] }[];
  }[];
  perguntasSemResposta: string[];
  pontosDeAtencao: { chave: string; sinal: AnswerFlag }[];
  /** Informações do administrador (não do cliente). Fonte citável como "correcao.N". */
  correcoesDoAdministrador: { chave: string; pergunta: string | null; texto: string }[];
}

/** Mascara dados pessoais que o cliente possa ter escrito em textos livres. */
export function redactPersonalData(texto: string): string {
  return texto
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[e-mail removido]")
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF removido]")
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, "[CNPJ removido]")
    .replace(/(\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b/g, "[telefone removido]");
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Resposta em texto legível (rótulos das opções, Sim/Não, R$, datas). */
export function formatAnswerText(q: { type: QuestionType; options: QuestionOption[] | null }, v: unknown): string {
  const rotulo = (x: unknown) => q.options?.find((o) => o.value === x)?.label ?? String(x);
  switch (q.type) {
    case "BOOLEAN":
      return v === true ? "Sim" : v === false ? "Não" : String(v);
    case "SINGLE_CHOICE":
      return rotulo(v);
    case "MULTIPLE_CHOICE":
      return Array.isArray(v) ? v.map(rotulo).join("; ") : String(v);
    case "CURRENCY":
      return typeof v === "number" ? BRL.format(v) : String(v);
    case "NUMBER":
      return typeof v === "number" ? v.toLocaleString("pt-BR") : String(v);
    case "DATE": {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
      return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
    }
    default:
      return redactPersonalData(String(v));
  }
}

export function buildAnalysisContext(input: {
  companyName: string;
  snapshot: BriefingSnapshot;
  answers: unknown;
  corrections: readonly CorrectionInput[];
}): { context: AnalysisContext; inputHash: string } {
  const visao = buildAnswersView(input.snapshot, input.answers);
  const titulos = new Map(visao.sections.flatMap((s) => s.questions.map((q) => [q.key, q.title] as const)));

  const secoes = visao.sections
    .map((s) => ({
      secao: s.title,
      parte: s.part === "UNIVERSAL" ? ("Questionário universal" as const) : ("Módulo do segmento" as const),
      // Só o que o cliente viu (perguntas ocultas pelas regras não foram feitas a ele); sem campos de contato.
      perguntas: s.questions
        .filter((q) => q.shown && !TIPOS_DE_CONTATO.includes(q.type))
        .map((q) => ({
          chave: q.key,
          pergunta: q.title,
          tipo: q.type,
          obrigatoria: q.required,
          resposta: q.answer === null ? null : formatAnswerText(q, q.answer),
          sinais: q.flags.filter((f) => f !== "INVALID_VALUE"),
        })),
    }))
    .filter((s) => s.perguntas.length > 0);

  const todas = secoes.flatMap((s) => s.perguntas);
  const context: AnalysisContext = {
    negocio: { empresa: redactPersonalData(input.companyName), segmento: input.snapshot.segment.name },
    questionario: {
      versoes: input.snapshot.questionnaires.map((q) => ({ questionario: q.title, versao: q.version })),
      contentHash: input.snapshot.contentHash,
    },
    secoes,
    perguntasSemResposta: todas.filter((p) => p.resposta === null).map((p) => p.chave),
    pontosDeAtencao: todas.flatMap((p) => p.sinais.filter((s) => s !== "OPTIONAL_UNANSWERED").map((s) => ({ chave: p.chave, sinal: s }))),
    correcoesDoAdministrador: input.corrections.map((c, i) => ({
      chave: `correcao.${i + 1}`,
      pergunta: c.questionKey ? (titulos.get(c.questionKey) ?? null) : null,
      texto: redactPersonalData(c.text),
    })),
  };
  return { context, inputHash: createHash("sha256").update(JSON.stringify(context)).digest("hex") };
}

/** Chaves que podem ser citadas como fonte: perguntas respondidas e correções do administrador. */
export function citableKeys(context: AnalysisContext): Set<string> {
  return new Set([
    ...context.secoes.flatMap((s) => s.perguntas.filter((p) => p.resposta !== null).map((p) => p.chave)),
    ...context.correcoesDoAdministrador.map((c) => c.chave),
  ]);
}
