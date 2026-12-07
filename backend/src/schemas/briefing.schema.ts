// Entradas das rotas de briefings (administrativas) e do link público.
import { z } from "zod";
import { answersSchema } from "./questionnaire.schema.js";

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const createBriefingBodySchema = z.object({
  clientName: z.string().trim().min(2, "informe o nome do cliente").max(120),
  companyName: z.string().trim().min(2, "informe o nome da empresa").max(160),
  email: textoOpcional(254).pipe(z.email("e-mail inválido").optional()),
  phone: textoOpcional(30).refine(
    (v) => v === undefined || (/^\+?[\d\s().-]+$/.test(v) && /^(55)?\d{10,11}$/.test(v.replace(/\D/g, ""))),
    "telefone inválido (DDD + número)",
  ),
  segmentSlug: z.string().regex(/^[a-z0-9-]{1,60}$/, "escolha um segmento"),
});
export type CreateBriefingBody = z.infer<typeof createBriefingBodySchema>;

export const briefingIdParamsSchema = z.object({ id: z.uuid("identificador inválido") });

export const regenerateLinkBodySchema = z.object({
  /** Necessário para liberar de novo um briefing já enviado (ação administrativa explícita). */
  reopen: z.boolean().optional().default(false),
});

export const publicAnswersBodySchema = z.object({ answers: answersSchema });
