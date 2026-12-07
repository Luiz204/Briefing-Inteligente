import type { Request, Response } from "express";
import type { CreateBriefingBody } from "../schemas/briefing.schema.js";
import type { BriefingService } from "../services/briefing.service.js";

type IdParams = { id: string };

export function createBriefingController(service: BriefingService) {
  return {
    async list(_req: Request, res: Response): Promise<void> {
      res.json(await service.list());
    },
    async create(req: Request<unknown, unknown, CreateBriefingBody>, res: Response): Promise<void> {
      res.status(201).json(await service.create(req.body));
    },
    async get(req: Request<IdParams>, res: Response): Promise<void> {
      res.json(await service.get(req.params.id));
    },
    async getAnswers(req: Request<IdParams>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.getAnswers(req.params.id));
    },
    async regenerateLink(req: Request<IdParams, unknown, { reopen: boolean }>, res: Response): Promise<void> {
      res.json(await service.regenerateLink(req.params.id, req.body.reopen));
    },
  };
}
