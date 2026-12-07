// Rotas da API, montadas em /api.
import { Router } from "express";
import type { DatabasePing } from "../services/health.service.js";
import { createQuestionnaireService } from "../services/questionnaire.service.js";
import type { QuestionnaireRepository } from "../services/questionnaire.types.js";
import { healthRoutes } from "./health.routes.js";
import { questionnaireRoutes, segmentRoutes } from "./questionnaire.routes.js";

export interface RouteDeps {
  databasePing?: DatabasePing;
  questionnaireRepository: QuestionnaireRepository;
}

export function apiRoutes(deps: RouteDeps): Router {
  const router = Router();
  const questionarios = createQuestionnaireService(deps.questionnaireRepository);
  router.use("/health", healthRoutes(deps.databasePing));
  router.use("/segments", segmentRoutes(questionarios));
  router.use("/questionnaires", questionnaireRoutes(questionarios));
  return router;
}
