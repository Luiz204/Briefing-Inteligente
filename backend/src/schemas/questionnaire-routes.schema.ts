// Entradas das rotas de questionários e segmentos.
import { z } from "zod";
import { answersSchema } from "./questionnaire.schema.js";

export const slugParamsSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{1,60}$/, "slug inválido"),
});

export const evaluateBodySchema = z.object({
  answers: answersSchema,
});
