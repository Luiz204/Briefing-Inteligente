// Rotas da API, montadas em /api.
import { Router } from "express";
import type { DatabasePing } from "../services/health.service.js";
import { healthRoutes } from "./health.routes.js";

export interface RouteDeps {
  databasePing?: DatabasePing;
}

export function apiRoutes(deps: RouteDeps = {}): Router {
  const router = Router();
  router.use("/health", healthRoutes(deps.databasePing));
  return router;
}
