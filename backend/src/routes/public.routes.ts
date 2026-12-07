// Rotas públicas do link do briefing (sem login, com limite de requisições por IP).
import { Router, type RequestHandler } from "express";
import { createPublicBriefingController } from "../controllers/public-briefing.controller.js";
import { validate } from "../middlewares/validate.js";
import { publicAnswersBodySchema } from "../schemas/briefing.schema.js";
import type { PublicBriefingService } from "../services/public-briefing.service.js";

export function publicRoutes(service: PublicBriefingService, limiter: RequestHandler, writeLimiter: RequestHandler): Router {
  const c = createPublicBriefingController(service);
  const router = Router();
  router.get("/briefing", limiter, c.open);
  router.post("/briefing/evaluate", writeLimiter, validate({ body: publicAnswersBodySchema }), c.evaluate);
  router.put("/briefing/draft", writeLimiter, validate({ body: publicAnswersBodySchema }), c.saveDraft);
  router.post("/briefing/submit", limiter, validate({ body: publicAnswersBodySchema }), c.submit);
  return router;
}
