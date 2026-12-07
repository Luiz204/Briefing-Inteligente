// Rotas públicas do link do briefing (sem login, com limite de requisições por IP).
import { Router, type RequestHandler } from "express";
import { createPublicBriefingController } from "../controllers/public-briefing.controller.js";
import { validate } from "../middlewares/validate.js";
import { publicAnswersBodySchema } from "../schemas/briefing.schema.js";
import type { PublicBriefingService } from "../services/public-briefing.service.js";

export function publicRoutes(service: PublicBriefingService, limiter: RequestHandler): Router {
  const c = createPublicBriefingController(service);
  const router = Router();
  router.use(limiter);
  router.get("/briefing", c.open);
  router.put("/briefing/draft", validate({ body: publicAnswersBodySchema }), c.saveDraft);
  router.post("/briefing/submit", validate({ body: publicAnswersBodySchema }), c.submit);
  return router;
}
