import { Router } from "express";
import { createAnalysisController } from "../controllers/analysis.controller.js";
import { createBriefingController } from "../controllers/briefing.controller.js";
import { validate } from "../middlewares/validate.js";
import {
  analysisParamsSchema,
  correctionBodySchema,
  itemParamsSchema,
  itemReviewBodySchema,
  reviewStatusBodySchema,
} from "../schemas/analysis.schema.js";
import { briefingIdParamsSchema, createBriefingBodySchema, regenerateLinkBodySchema } from "../schemas/briefing.schema.js";
import type { AnalysisService } from "../services/analysis/analysis.service.js";
import type { BriefingService } from "../services/briefing.service.js";

export function briefingRoutes(service: BriefingService, analyses: AnalysisService): Router {
  const c = createBriefingController(service);
  const ia = createAnalysisController(analyses);
  const router = Router();
  router.get("/", c.list);
  router.post("/", validate({ body: createBriefingBodySchema }), c.create);
  router.get("/:id", validate({ params: briefingIdParamsSchema }), c.get);
  // Somente leitura: não existe rota para alterar as respostas do cliente.
  router.get("/:id/answers", validate({ params: briefingIdParamsSchema }), c.getAnswers);
  router.post("/:id/link", validate({ params: briefingIdParamsSchema, body: regenerateLinkBodySchema }), c.regenerateLink);

  // Análise de requisitos por IA (histórico de versões) e revisão do administrador.
  router.get("/:id/analyses", validate({ params: briefingIdParamsSchema }), ia.list);
  router.post("/:id/analyses", validate({ params: briefingIdParamsSchema }), ia.start);
  router.get("/:id/analyses/:analysisId", validate({ params: analysisParamsSchema }), ia.get);
  router.patch("/:id/analyses/:analysisId/items/:itemId", validate({ params: itemParamsSchema, body: itemReviewBodySchema }), ia.reviewItem);
  router.put("/:id/analyses/:analysisId/review", validate({ params: analysisParamsSchema, body: reviewStatusBodySchema }), ia.setReviewStatus);
  // Correções do administrador: registro à parte, nunca alteram as respostas do cliente.
  router.get("/:id/corrections", validate({ params: briefingIdParamsSchema }), ia.listCorrections);
  router.post("/:id/corrections", validate({ params: briefingIdParamsSchema, body: correctionBodySchema }), ia.addCorrection);
  return router;
}
