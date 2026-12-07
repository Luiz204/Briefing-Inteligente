// Limite de requisições por IP (login e link público), com a resposta no formato padrão de erro.
import { rateLimit } from "express-rate-limit";

export interface RateLimitConfig {
  windowMs: number;
  limit: number;
}

export const DEFAULT_RATE_LIMITS = {
  /** Tentativas de login por IP. */
  login: { windowMs: 15 * 60_000, limit: 10 },
  /** Abrir o link e enviar as respostas, por IP. */
  public: { windowMs: 15 * 60_000, limit: 120 },
  /** Avaliar e salvar rascunho (o formulário chama várias vezes durante o preenchimento), por IP. */
  publicWrite: { windowMs: 15 * 60_000, limit: 600 },
} satisfies Record<string, RateLimitConfig>;

export function createRateLimiter(cfg: RateLimitConfig) {
  return rateLimit({
    windowMs: cfg.windowMs,
    limit: cfg.limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "RATE_LIMITED", message: "Muitas requisições. Aguarde alguns minutos e tente de novo." } });
    },
  });
}
