import type { Request, Response } from "express";
import { currentAdmin } from "../middlewares/require-admin.js";
import type { AnalysisService } from "../services/analysis/analysis.service.js";

type Id = { id: string };
type IdAnalise = { id: string; analysisId: string };
type IdItem = IdAnalise & { itemId: string };

export function createAnalysisController(service: AnalysisService) {
  return {
    async list(req: Request<Id>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.list(req.params.id));
    },
    async start(req: Request<Id>, res: Response): Promise<void> {
      res.status(202).json(await service.start(req.params.id));
    },
    async get(req: Request<IdAnalise>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.get(req.params.id, req.params.analysisId));
    },
    async reviewItem(req: Request<IdItem, unknown, { decision?: "PENDING" | "APPROVED" | "REJECTED"; edits?: Record<string, string>; note?: string }>, res: Response): Promise<void> {
      res.json(await service.reviewItem(req.params.id, req.params.analysisId, req.params.itemId, req.body, currentAdmin(res).id));
    },
    async setReviewStatus(req: Request<IdAnalise, unknown, { reviewed: boolean; generalNote?: string }>, res: Response): Promise<void> {
      res.json(await service.setReviewStatus(req.params.id, req.params.analysisId, req.body.reviewed, req.body.generalNote, currentAdmin(res).id));
    },
    async listCorrections(req: Request<Id>, res: Response): Promise<void> {
      res.json(await service.listCorrections(req.params.id));
    },
    async addCorrection(req: Request<Id, unknown, { questionKey?: string; text: string }>, res: Response): Promise<void> {
      res.status(201).json(await service.addCorrection(req.params.id, req.body, currentAdmin(res).id));
    },
  };
}
