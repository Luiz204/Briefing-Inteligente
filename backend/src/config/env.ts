// Variáveis de ambiente validadas com Zod na inicialização: a API não sobe com configuração inválida.
import "dotenv/config";
import { z } from "zod";

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL é obrigatória" })
    .refine((v) => /^postgres(ql)?:\/\//.test(v), "DATABASE_URL deve ser uma URL do PostgreSQL"),
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:5173")
    .transform((v) => v.split(",").map((o) => o.trim()).filter(Boolean)),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const detalhes = result.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Variáveis de ambiente inválidas:\n${detalhes}`);
  }
  return result.data;
}

export const env = loadEnv();
