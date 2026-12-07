// O token do link chega no cabeçalho Authorization (o link guarda o token no fragmento #, fora da URL e dos logs).
import type { Request, Response } from "express";
import type { Answers } from "../schemas/questionnaire.schema.js";
import type { PublicBriefingService } from "../services/public-briefing.service.js";

function tokenDa(req: { get(name: "authorization"): string | undefined }): string | undefined {
  const m = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "");
  return m?.[1];
}

export function createPublicBriefingController(service: PublicBriefingService) {
  return {
    async open(req: Request, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.open(tokenDa(req)));
    },
    async evaluate(req: Request<unknown, unknown, { answers: Answers }>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.evaluate(tokenDa(req), req.body.answers));
    },
    async saveDraft(req: Request<unknown, unknown, { answers: Answers }>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.saveDraft(tokenDa(req), req.body.answers));
    },
    async submit(req: Request<unknown, unknown, { answers: Answers }>, res: Response): Promise<void> {
      res.set("Cache-Control", "no-store").json(await service.submit(tokenDa(req), req.body.answers));
    },
  };
}
