import type { Request, Response } from "express";
import type { Answers } from "../schemas/questionnaire.schema.js";
import type { QuestionnaireService } from "../services/questionnaire.service.js";

type SlugParams = { slug: string };

export function createQuestionnaireController(service: QuestionnaireService) {
  return {
    async listSegments(_req: Request, res: Response): Promise<void> {
      res.json(await service.listSegments());
    },
    async getSegmentQuestionnaire(req: Request<SlugParams>, res: Response): Promise<void> {
      res.json(await service.forSegment(req.params.slug));
    },
    async evaluateSegmentAnswers(req: Request<SlugParams, unknown, { answers: Answers }>, res: Response): Promise<void> {
      res.json(await service.evaluate(req.params.slug, req.body.answers));
    },
    async listQuestionnaires(_req: Request, res: Response): Promise<void> {
      res.json(await service.listQuestionnaires());
    },
    async getQuestionnaire(req: Request<SlugParams>, res: Response): Promise<void> {
      res.json(await service.getQuestionnaire(req.params.slug));
    },
  };
}
