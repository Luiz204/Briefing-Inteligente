import { Router } from "express";
import { createBriefingController } from "../controllers/briefing.controller.js";
import { validate } from "../middlewares/validate.js";
import { briefingIdParamsSchema, createBriefingBodySchema, regenerateLinkBodySchema } from "../schemas/briefing.schema.js";
import type { BriefingService } from "../services/briefing.service.js";

export function briefingRoutes(service: BriefingService): Router {
  const c = createBriefingController(service);
  const router = Router();
  router.get("/", c.list);
  router.post("/", validate({ body: createBriefingBodySchema }), c.create);
  router.get("/:id", validate({ params: briefingIdParamsSchema }), c.get);
  router.post("/:id/link", validate({ params: briefingIdParamsSchema, body: regenerateLinkBodySchema }), c.regenerateLink);
  return router;
}
