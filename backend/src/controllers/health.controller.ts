import type { Request, Response } from "express";
import { getHealth, type DatabasePing } from "../services/health.service.js";

export function createHealthController(ping?: DatabasePing) {
  return async (_req: Request, res: Response): Promise<void> => {
    const health = await getHealth(ping);
    res.status(health.status === "ok" ? 200 : 503).json(health);
  };
}
