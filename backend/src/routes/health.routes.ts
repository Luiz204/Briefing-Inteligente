import { Router } from "express";
import { createHealthController } from "../controllers/health.controller.js";
import type { DatabasePing } from "../services/health.service.js";

export function healthRoutes(ping?: DatabasePing): Router {
  const router = Router();
  router.get("/", createHealthController(ping));
  return router;
}
