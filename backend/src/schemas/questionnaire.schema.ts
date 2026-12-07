// Estrutura dos questionários (definições, regras condicionais e respostas), validada com Zod.
// É a fonte de verdade dos tipos: o seed valida os arquivos de src/data/questionnaires com estes schemas,
// e o serviço valida o JSON lido do banco (options e showIf) antes de usá-lo.
import { z } from "zod";

export const QUESTION_TYPES = [
  "SHORT_TEXT",
  "LONG_TEXT",
  "NUMBER",
  "CURRENCY",
  "BOOLEAN",
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "DATE",
  "EMAIL",
  "PHONE",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const CHOICE_TYPES: readonly QuestionType[] = ["SINGLE_CHOICE", "MULTIPLE_CHOICE"];

/** Chaves estáveis: minúsculas, números e "_", com partes separadas por "." (ex.: "comercio.controla_estoque"). */
const keySchema = z
  .string()
  .regex(/^[a-z0-9_]+(\.[a-z0-9_]+)*$/, "use letras minúsculas, números, _ e . (ex.: comercio.controla_estoque)");

export const questionOptionSchema = z.object({
  value: z.string().regex(/^[a-z0-9_]+$/, "o valor da opção deve ter só letras minúsculas, números e _"),
  label: z.string().trim().min(1),
});
export type QuestionOption = z.infer<typeof questionOptionSchema>;

/**
 * Regra simples sobre a resposta de outra pergunta:
 * - equals / notEquals: igualdade ou diferença (sim/não, seleção única, número, texto);
 * - includes: a opção `value` foi marcada numa pergunta de seleção múltipla.
 */
export const simpleConditionSchema = z.discriminatedUnion("operator", [
  z.object({ question: keySchema, operator: z.literal("equals"), value: z.union([z.string(), z.number(), z.boolean()]) }),
  z.object({ question: keySchema, operator: z.literal("notEquals"), value: z.union([z.string(), z.number(), z.boolean()]) }),
  z.object({ question: keySchema, operator: z.literal("includes"), value: z.string() }),
]);
export type SimpleCondition = z.infer<typeof simpleConditionSchema>;

/** Regra condicional: uma condição simples, ou todas (all) / alguma (any) de uma lista de condições simples. */
export const conditionSchema = z.union([
  simpleConditionSchema,
  z.object({ all: z.array(simpleConditionSchema).min(2) }),
  z.object({ any: z.array(simpleConditionSchema).min(2) }),
]);
export type Condition = z.infer<typeof conditionSchema>;

export const questionDefinitionSchema = z.object({
  key: keySchema,
  title: z.string().trim().min(3),
  description: z.string().trim().min(1).optional(),
  type: z.enum(QUESTION_TYPES),
  required: z.boolean().default(false),
  options: z.array(questionOptionSchema).optional(),
  showIf: conditionSchema.optional(),
});
export type QuestionDefinitionInput = z.input<typeof questionDefinitionSchema>;
export type QuestionDefinition = z.output<typeof questionDefinitionSchema>;

export const sectionDefinitionSchema = z.object({
  key: z.string().regex(/^[a-z0-9_]+$/),
  title: z.string().trim().min(3),
  description: z.string().trim().min(1).optional(),
  questions: z.array(questionDefinitionSchema).min(1),
});
export type SectionDefinition = z.output<typeof sectionDefinitionSchema>;

export const questionnaireDefinitionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().trim().min(3),
  description: z.string().trim().min(1).optional(),
  kind: z.enum(["UNIVERSAL", "SEGMENT"]),
  /** Slug do segmento (obrigatório nos módulos de segmento). */
  segmentSlug: z.string().regex(/^[a-z0-9-]+$/).optional(),
  version: z.number().int().positive(),
  sections: z.array(sectionDefinitionSchema).min(1),
});
export type QuestionnaireDefinitionInput = z.input<typeof questionnaireDefinitionSchema>;
export type QuestionnaireDefinition = z.output<typeof questionnaireDefinitionSchema>;

/** Respostas de um briefing: chave da pergunta -> valor. */
export const answersSchema = z.record(z.string(), z.unknown());
export type Answers = z.infer<typeof answersSchema>;
