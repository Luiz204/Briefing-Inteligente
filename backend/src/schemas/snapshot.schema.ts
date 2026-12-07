// Snapshot: cópia da estrutura dos questionários gravada no briefing no momento da criação.
// O que o cliente responde vem daqui, nunca do questionário atual do banco.
import { z } from "zod";
import { conditionSchema, QUESTION_TYPES, questionOptionSchema } from "./questionnaire.schema.js";

export const SNAPSHOT_SCHEMA_VERSION = 1;

export const snapshotQuestionSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  type: z.enum(QUESTION_TYPES),
  required: z.boolean(),
  order: z.number().int(),
  options: z.array(questionOptionSchema).nullable(),
  showIf: conditionSchema.nullable(),
});

export const snapshotSectionSchema = z.object({
  key: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  order: z.number().int(),
  questions: z.array(snapshotQuestionSchema),
});

export const snapshotQuestionnaireSchema = z.object({
  slug: z.string(),
  title: z.string(),
  kind: z.enum(["UNIVERSAL", "SEGMENT"]),
  version: z.number().int(),
  sections: z.array(snapshotSectionSchema),
});

export const briefingSnapshotSchema = z.object({
  schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
  createdAt: z.iso.datetime(),
  segment: z.object({ slug: z.string(), name: z.string() }),
  /** SHA-256 da estrutura dos questionários: identifica exatamente as definições usadas. */
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  /** Universal primeiro; depois o módulo do segmento, quando houver. */
  questionnaires: z.array(snapshotQuestionnaireSchema).min(1),
});
export type BriefingSnapshot = z.infer<typeof briefingSnapshotSchema>;
export type SnapshotQuestionnaire = z.infer<typeof snapshotQuestionnaireSchema>;
