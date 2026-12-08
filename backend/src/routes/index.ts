// Rotas da API, montadas em /api.
//   públicas:        /health, /auth/login, /auth/logout, /public/*  (link do cliente, com limite por IP)
//   administrativas: /auth/me, /segments, /questionnaires, /briefings (exigem sessão)
import { Router } from "express";
import { createRateLimiter, DEFAULT_RATE_LIMITS, type RateLimitConfig } from "../middlewares/rate-limit.js";
import { requireAdmin } from "../middlewares/require-admin.js";
import type { AiProvider } from "../services/ai/provider.js";
import type { AnalysisRepository } from "../services/analysis/analysis.repository.js";
import { createAnalysisService, type AnalysisService } from "../services/analysis/analysis.service.js";
import type { AuthRepository } from "../services/auth.repository.js";
import { createAuthService } from "../services/auth.service.js";
import type { BriefingRepository } from "../services/briefing.repository.js";
import { createBriefingService } from "../services/briefing.service.js";
import type { DatabasePing } from "../services/health.service.js";
import { createPublicBriefingService } from "../services/public-briefing.service.js";
import { createQuestionnaireService } from "../services/questionnaire.service.js";
import type { QuestionnaireRepository } from "../services/questionnaire.types.js";
import { authRoutes } from "./auth.routes.js";
import { briefingRoutes } from "./briefing.routes.js";
import { healthRoutes } from "./health.routes.js";
import { publicRoutes } from "./public.routes.js";
import { questionnaireRoutes, segmentRoutes } from "./questionnaire.routes.js";

export interface RouteDeps {
  databasePing?: DatabasePing;
  questionnaireRepository: QuestionnaireRepository;
  authRepository: AuthRepository;
  briefingRepository: BriefingRepository;
  analysisRepository: AnalysisRepository;
  aiProvider: AiProvider;
  aiTimeoutMs: number;
  /** Recebe o serviço de análise criado (para os testes esperarem as execuções em segundo plano). */
  onAnalysisService?: (s: AnalysisService) => void;
  log?: (msg: string) => void;
  sessionTtlMs: number;
  linkTtlDays: number;
  publicAppUrl: string;
  now?: () => Date;
  rateLimits?: Partial<Record<keyof typeof DEFAULT_RATE_LIMITS, RateLimitConfig>>;
}

export function apiRoutes(deps: RouteDeps): Router {
  const relogio = deps.now ? { now: deps.now } : {};
  const limites = { ...DEFAULT_RATE_LIMITS, ...deps.rateLimits };
  const auth = createAuthService(deps.authRepository, { sessionTtlMs: deps.sessionTtlMs, ...relogio });
  const questionarios = createQuestionnaireService(deps.questionnaireRepository);
  const analises = createAnalysisService(
    { briefings: deps.briefingRepository, analyses: deps.analysisRepository, provider: deps.aiProvider },
    { timeoutMs: deps.aiTimeoutMs, ...relogio, ...(deps.log ? { log: deps.log } : {}) },
  );
  deps.onAnalysisService?.(analises);
  const briefings = createBriefingService(deps.briefingRepository, questionarios, {
    linkTtlDays: deps.linkTtlDays,
    publicAppUrl: deps.publicAppUrl,
    analysisStates: (ids) => analises.states(ids),
    ...relogio,
  });
  const publico = createPublicBriefingService(deps.briefingRepository, relogio);
  const guard = requireAdmin(auth);

  const router = Router();
  router.use("/health", healthRoutes(deps.databasePing));
  router.use("/auth", authRoutes(auth, guard, createRateLimiter(limites.login)));
  router.use("/public", publicRoutes(publico, createRateLimiter(limites.public), createRateLimiter(limites.publicWrite)));
  router.use("/segments", guard, segmentRoutes(questionarios));
  router.use("/questionnaires", guard, questionnaireRoutes(questionarios));
  router.use("/briefings", guard, briefingRoutes(briefings, analises));
  return router;
}
