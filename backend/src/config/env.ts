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
  /** Endereço do frontend, usado para montar o link público enviado ao cliente. */
  PUBLIC_APP_URL: z.url().default("http://localhost:5173").transform((v) => v.replace(/\/$/, "")),
  /** Duração da sessão do administrador, em horas. */
  SESSION_TTL_HOURS: z.coerce.number().positive().max(24 * 30).default(12),
  /** Validade dos links públicos, em dias (0 = sem prazo). */
  PUBLIC_LINK_TTL_DAYS: z.coerce.number().int().min(0).max(365).default(30),
  /** Atrás de proxy (Vercel, Nginx): quantos saltos confiar para obter o IP real. 0 = não confiar. */
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  /** Provedor da análise por IA (hoje só "anthropic"). */
  AI_PROVIDER: z.enum(["anthropic"]).default("anthropic"),
  /** Modelo usado na análise. */
  AI_MODEL: z.string().min(1).default("claude-opus-5-5"),
  /** Profundidade do raciocínio do modelo (custo e tempo sobem com ela). */
  AI_EFFORT: z.enum(["low", "medium", "high", "xhigh", "max"]).default("high"),
  /** Limite de tokens da resposta da análise. */
  AI_MAX_TOKENS: z.coerce.number().int().min(4000).max(128000).default(32000),
  /** Tempo limite de uma análise, em milissegundos. */
  AI_TIMEOUT_MS: z.coerce.number().int().min(10_000).max(900_000).default(300_000),
  /** Chave da API da Anthropic. Fica só no servidor; sem ela, a análise responde "não configurada". */
  ANTHROPIC_API_KEY: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined)),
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
