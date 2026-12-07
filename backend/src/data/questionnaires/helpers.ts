// Atalhos para escrever os questionários de forma legível.
import type { QuestionOption } from "../../schemas/questionnaire.schema.js";

/** Opções a partir de pares [valor, rótulo]. O valor é estável (gravado nas respostas); o rótulo pode mudar. */
export function opcoes(...pares: [value: string, label: string][]): QuestionOption[] {
  return pares.map(([value, label]) => ({ value, label }));
}

/** Regra "a pergunta X foi respondida com Sim" (pergunta do tipo BOOLEAN). */
export function seSim(question: string) {
  return { question, operator: "equals" as const, value: true };
}

/** Opções do padrão "Sim / Não / Já utilizo um sistema para isso / Não sei informar". */
export const SIM_NAO_JA_UTILIZO = opcoes(
  ["sim", "Sim"],
  ["nao", "Não"],
  ["ja_utilizo", "Já utilizo um sistema para isso"],
  ["nao_sei", "Não sei informar"],
);
