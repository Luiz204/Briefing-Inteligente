import { Router } from "express";
import { createQuestionnaireController } from "../controllers/questionnaire.controller.js";
import { validate } from "../middlewares/validate.js";
import { evaluateBodySchema, slugParamsSchema } from "../schemas/questionnaire-routes.schema.js";
import type { QuestionnaireService } from "../services/questionnaire.service.js";

export function segmentRoutes(service: QuestionnaireService): Router {
  const c = createQuestionnaireController(service);
  const router = Router();
  router.get("/", c.listSegments);
  router.get("/:slug/questionnaire", validate({ params: slugParamsSchema }), c.getSegmentQuestionnaire);
  router.post("/:slug/questionnaire/evaluate", validate({ params: slugParamsSchema, body: evaluateBodySchema }), c.evaluateSegmentAnswers);
  return router;
}

export function questionnaireRoutes(service: QuestionnaireService): Router {
  const c = createQuestionnaireController(service);
  const router = Router();
  router.get("/", c.listQuestionnaires);
  router.get("/:slug", validate({ params: slugParamsSchema }), c.getQuestionnaire);
  return router;
}
