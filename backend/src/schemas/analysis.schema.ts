// Estrutura da análise de requisitos produzida pela IA (validada com Zod) e da revisão do administrador.
// O mesmo schema é enviado ao provedor como formato obrigatório da resposta (saída estruturada).
import { z } from "zod";

/**
 * Origem e confiabilidade de cada informação:
 * - CONFIRMED: dito explicitamente pelo cliente (precisa de fonte);
 * - INFERRED: interpretação das respostas, ainda não confirmada;
 * - SUGGESTED: recomendação da IA, não pedida pelo cliente;
 * - PENDING: depende de esclarecimento.
 */
export const CLASSIFICATIONS = ["CONFIRMED", "INFERRED", "SUGGESTED", "PENDING"] as const;
export const classificationSchema = z.enum(CLASSIFICATIONS);
export type Classification = z.infer<typeof classificationSchema>;

export const prioritySchema = z.enum(["HIGH", "MEDIUM", "LOW"]);

/** Pergunta e trecho da resposta do cliente que sustentam a informação. */
export const sourceSchema = z.object({
  questionKey: z.string().describe("Chave exata da pergunta no briefing (ex.: geral.principais_dificuldades)."),
  excerpt: z.string().describe("Trecho curto da resposta do cliente que sustenta a informação, copiado das respostas."),
});
export type Source = z.infer<typeof sourceSchema>;

/** Afirmação com origem (usada no resumo e no diagnóstico). */
export const statementSchema = z.object({
  text: z.string(),
  classification: classificationSchema,
  sources: z.array(sourceSchema),
});
export type Statement = z.infer<typeof statementSchema>;

const comOrigem = { classification: classificationSchema, sources: z.array(sourceSchema) };
const comPrioridade = {
  priority: prioritySchema,
  priorityRationale: z.string().describe("Por que esta prioridade é sugerida (é uma sugestão, não uma decisão)."),
};

export const functionalRequirementSchema = z.object({
  id: z.string().describe("RF-001, RF-002..."),
  name: z.string(),
  description: z.string(),
  rationale: z.string().describe("Justificativa ligada ao que o cliente relatou."),
  ...comOrigem,
  ...comPrioridade,
});

export const NFR_CATEGORIES = ["SECURITY", "PRIVACY", "PERFORMANCE", "AVAILABILITY", "USABILITY", "RESPONSIVENESS", "SCALABILITY", "BACKUP", "AUDIT", "OTHER"] as const;
export const nonFunctionalRequirementSchema = z.object({
  id: z.string().describe("RNF-001, RNF-002..."),
  category: z.enum(NFR_CATEGORIES),
  name: z.string(),
  description: z.string(),
  rationale: z.string(),
  ...comOrigem,
});

export const RULE_CATEGORIES = ["OPERATION_CONDITION", "RESTRICTION", "APPROVAL", "SCHEDULING", "FINANCIAL", "INVENTORY", "PERMISSION", "OTHER"] as const;
export const businessRuleSchema = z.object({
  id: z.string().describe("RN-001, RN-002..."),
  category: z.enum(RULE_CATEGORIES),
  description: z.string(),
  ...comOrigem,
});

export const INTEGRATION_KINDS = ["EXISTING_SYSTEM", "DESIRED_INTEGRATION", "THIRD_PARTY_DEPENDENCY"] as const;
export const integrationSchema = z.object({
  id: z.string().describe("INT-001, INT-002..."),
  name: z.string(),
  kind: z.enum(INTEGRATION_KINDS),
  purpose: z.string(),
  toConfirm: z.array(z.string()).describe("O que precisa ser confirmado (a viabilidade técnica não está validada)."),
  ...comOrigem,
});

export const moduleSchema = z.object({
  id: z.string().describe("MOD-001, MOD-002..."),
  name: z.string(),
  objective: z.string(),
  features: z.array(z.string()),
  relatedRequirements: z.array(z.string()).describe("Ids de requisitos funcionais relacionados (RF-...)."),
  rationale: z.string(),
  ...comPrioridade,
  classification: classificationSchema,
});

export const RISK_TYPES = ["CONTRADICTION", "EXTERNAL_DEPENDENCY", "TECHNICAL_INVESTIGATION", "SCOPE", "TIMELINE_OR_COMPLEXITY"] as const;
export const riskSchema = z.object({
  id: z.string().describe("RISCO-001, RISCO-002..."),
  type: z.enum(RISK_TYPES),
  description: z.string(),
  impact: z.string(),
  ...comOrigem,
});

export const pendingItemSchema = z.object({
  id: z.string().describe("PEND-001, PEND-002..."),
  question: z.string(),
  reason: z.string(),
  dependsOn: z.array(z.string()).describe("Ids de requisitos, módulos ou decisões que dependem da resposta."),
  priority: prioritySchema,
});

export const followUpQuestionSchema = z.object({
  id: z.string().describe("PERG-001, PERG-002..."),
  question: z.string().describe("Pergunta objetiva para o administrador fazer ao cliente."),
  gap: z.string().describe("Lacuna concreta da análise que a pergunta esclarece."),
  relatedIds: z.array(z.string()),
});

export const analysisResultSchema = z.object({
  executiveSummary: z.object({
    companyName: z.string(),
    segment: z.string(),
    businessDescription: statementSchema,
    mainObjective: statementSchema,
    mainProblems: z.array(statementSchema),
    expectedOutcome: statementSchema,
  }),
  diagnosis: z.object({
    currentOperation: z.array(statementSchema),
    manualProcesses: z.array(statementSchema),
    reportedDifficulties: z.array(statementSchema),
    automationOpportunities: z.array(statementSchema),
    priorityNeeds: z.array(statementSchema),
  }),
  functionalRequirements: z.array(functionalRequirementSchema),
  nonFunctionalRequirements: z.array(nonFunctionalRequirementSchema),
  businessRules: z.array(businessRuleSchema),
  integrations: z.array(integrationSchema),
  modules: z.array(moduleSchema),
  risks: z.array(riskSchema),
  pendingItems: z.array(pendingItemSchema),
  followUpQuestions: z.array(followUpQuestionSchema),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

/** Grupos com itens revisáveis (cada item tem `id`). */
export const REVIEWABLE_GROUPS = [
  "functionalRequirements",
  "nonFunctionalRequirements",
  "businessRules",
  "integrations",
  "modules",
  "risks",
  "pendingItems",
  "followUpQuestions",
] as const;
export type ReviewableGroup = (typeof REVIEWABLE_GROUPS)[number];

/** Campos de texto que o administrador pode editar, por grupo (o resultado da IA fica intacto). */
export const EDITABLE_FIELDS: Record<ReviewableGroup, readonly string[]> = {
  functionalRequirements: ["name", "description", "rationale", "priority"],
  nonFunctionalRequirements: ["name", "description", "rationale"],
  businessRules: ["description"],
  integrations: ["name", "purpose"],
  modules: ["name", "objective", "rationale", "priority"],
  risks: ["description", "impact"],
  pendingItems: ["question", "reason", "priority"],
  followUpQuestions: ["question", "gap"],
};

/* ---------- Revisão do administrador (guardada à parte do resultado) ---------- */

export const reviewDecisionSchema = z.enum(["PENDING", "APPROVED", "REJECTED"]);

export const itemReviewSchema = z.object({
  decision: reviewDecisionSchema.default("PENDING"),
  /** Valores editados pelo administrador (sobrepõem os da IA na exibição). */
  edits: z.record(z.string(), z.string()).default({}),
  note: z.string().max(2000).optional(),
  updatedAt: z.string(),
  updatedBy: z.string().optional(),
});
export type ItemReview = z.infer<typeof itemReviewSchema>;

export const analysisReviewSchema = z.object({
  items: z.record(z.string(), itemReviewSchema).default({}),
  generalNote: z.string().max(5000).optional(),
});
export type AnalysisReview = z.infer<typeof analysisReviewSchema>;

export const itemReviewBodySchema = z
  .object({
    decision: reviewDecisionSchema.optional(),
    edits: z.record(z.string(), z.string().trim().min(1).max(5000)).optional(),
    note: z.string().trim().max(2000).optional(),
  })
  .refine((b) => b.decision !== undefined || b.edits !== undefined || b.note !== undefined, "envie decision, edits ou note");

export const reviewStatusBodySchema = z.object({
  reviewed: z.boolean(),
  generalNote: z.string().trim().max(5000).optional(),
});

export const correctionBodySchema = z.object({
  questionKey: z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)*$/).optional(),
  text: z.string().trim().min(3, "escreva a correção").max(2000),
});

export const analysisParamsSchema = z.object({ id: z.uuid("identificador inválido"), analysisId: z.uuid("identificador inválido") });
export const itemParamsSchema = analysisParamsSchema.extend({ itemId: z.string().regex(/^[A-Z]{2,6}-\d{1,4}$/, "item inválido") });
