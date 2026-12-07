// Visão administrativa das respostas de um briefing (somente leitura).
// Interpreta as respostas com o SNAPSHOT gravado no briefing (nunca com o questionário atual do banco) e com o
// mesmo motor de regras, para saber quais perguntas o cliente viu. Não altera nada: só lê e sinaliza.
import type { BriefingSnapshot } from "../schemas/snapshot.schema.js";
import type { Condition, QuestionOption, QuestionType } from "../schemas/questionnaire.schema.js";
import { isAnswered, validateAnswers } from "./questionnaire-engine.js";
import { snapshotQuestions } from "./snapshot.js";

/** Situações objetivas que podem merecer atenção (nunca um julgamento sobre a resposta). */
export type AnswerFlag =
  /** obrigatória exibida e sem resposta (só em dados antigos ou rascunho) */
  | "REQUIRED_UNANSWERED"
  /** opcional exibida e sem resposta */
  | "OPTIONAL_UNANSWERED"
  /** texto longo com poucas palavras */
  | "BRIEF_TEXT"
  /** cliente escolheu "Não sei informar" */
  | "UNSURE"
  /** cliente marcou "Outro/Outra" (pode valer pedir detalhes) */
  | "OTHER_SELECTED"
  /** valor gravado não corresponde ao tipo ou às opções da pergunta */
  | "INVALID_VALUE";

export interface AnswerItem {
  key: string;
  title: string;
  description: string | null;
  type: QuestionType;
  required: boolean;
  options: QuestionOption[] | null;
  /** Regra de exibição (para mostrar por que a pergunta apareceu ou não). */
  showIf: Condition | null;
  /** Se a pergunta foi exibida ao cliente com as respostas finais. */
  shown: boolean;
  /** Resposta original, exatamente como gravada (null = sem resposta). */
  answer: unknown;
  flags: AnswerFlag[];
}

export interface AnswerSection {
  id: string;
  part: "UNIVERSAL" | "SEGMENT";
  questionnaireTitle: string;
  key: string;
  title: string;
  description: string | null;
  /** Se ao menos uma pergunta da seção foi exibida. */
  shown: boolean;
  questions: AnswerItem[];
}

export interface IntegrityIssue {
  question: string;
  code: "UNKNOWN_QUESTION" | "ANSWER_TO_HIDDEN_QUESTION" | "INVALID_VALUE";
  message: string;
}

/** Texto longo com menos palavras que isto recebe o sinal BRIEF_TEXT. */
export const BRIEF_TEXT_WORDS = 5;

function palavras(v: unknown): number {
  return typeof v === "string" ? v.trim().split(/\s+/).filter(Boolean).length : 0;
}

export function buildAnswersView(snapshot: BriefingSnapshot, storedAnswers: unknown) {
  const answers: Record<string, unknown> =
    storedAnswers && typeof storedAnswers === "object" && !Array.isArray(storedAnswers) ? (storedAnswers as Record<string, unknown>) : {};
  const avaliacao = validateAnswers(snapshotQuestions(snapshot), answers);
  const exibidas = new Set(avaliacao.visibleQuestions);
  const invalidas = new Map(avaliacao.errors.filter((e) => e.code === "INVALID_VALUE").map((e) => [e.question, e.message]));

  const issues: IntegrityIssue[] = [
    ...avaliacao.errors
      .filter((e) => e.code === "UNKNOWN_QUESTION")
      .map((e) => ({ question: e.question, code: "UNKNOWN_QUESTION" as const, message: "Resposta para uma pergunta que não está no questionário enviado." })),
    ...avaliacao.ignored.map((k) => ({ question: k, code: "ANSWER_TO_HIDDEN_QUESTION" as const, message: "Resposta guardada para uma pergunta que não foi exibida ao cliente." })),
    ...[...invalidas].map(([k, m]) => ({ question: k, code: "INVALID_VALUE" as const, message: `Valor gravado inválido: ${m}.` })),
  ];

  const sections: AnswerSection[] = snapshot.questionnaires.flatMap((q, i) =>
    q.sections.map((s) => {
      const questions: AnswerItem[] = s.questions.map((p) => {
        const shown = exibidas.has(p.key);
        const valor = answers[p.key];
        const respondida = shown && isAnswered(valor);
        const flags: AnswerFlag[] = [];
        if (shown && !respondida) flags.push(p.required ? "REQUIRED_UNANSWERED" : "OPTIONAL_UNANSWERED");
        if (respondida) {
          if (invalidas.has(p.key)) flags.push("INVALID_VALUE");
          if (p.type === "LONG_TEXT" && palavras(valor) < BRIEF_TEXT_WORDS) flags.push("BRIEF_TEXT");
          const escolhidas = Array.isArray(valor) ? valor : [valor];
          if (escolhidas.includes("nao_sei")) flags.push("UNSURE");
          if (escolhidas.some((v) => v === "outro" || v === "outra")) flags.push("OTHER_SELECTED");
        }
        return {
          key: p.key,
          title: p.title,
          description: p.description,
          type: p.type,
          required: p.required,
          options: p.options,
          showIf: p.showIf,
          shown,
          // Pergunta não exibida nunca aparece como respondida, mesmo que haja valor guardado (vai para `issues`).
          answer: respondida ? valor : null,
          flags,
        };
      });
      return {
        id: `${i}:${s.key}`,
        part: q.kind,
        questionnaireTitle: q.title,
        key: s.key,
        title: s.title,
        description: s.description,
        shown: questions.some((x) => x.shown),
        questions,
      };
    }),
  );

  const todas = sections.flatMap((s) => s.questions);
  const exibidasLista = todas.filter((x) => x.shown);
  const ATENCAO: AnswerFlag[] = ["REQUIRED_UNANSWERED", "BRIEF_TEXT", "UNSURE", "OTHER_SELECTED", "INVALID_VALUE"];
  return {
    sections,
    summary: {
      shown: exibidasLista.length,
      answered: exibidasLista.filter((x) => x.answer !== null).length,
      unansweredRequired: exibidasLista.filter((x) => x.flags.includes("REQUIRED_UNANSWERED")).length,
      unansweredOptional: exibidasLista.filter((x) => x.flags.includes("OPTIONAL_UNANSWERED")).length,
      notShown: todas.length - exibidasLista.length,
      attention: exibidasLista.filter((x) => x.flags.some((f) => ATENCAO.includes(f))).length,
    },
    integrity: { consistent: issues.length === 0, issues },
  };
}
