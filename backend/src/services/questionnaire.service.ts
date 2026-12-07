// Regras de negócio da consulta de questionários: universal + módulo do segmento, e avaliação de respostas.
import type { Answers } from "../schemas/questionnaire.schema.js";
import { AppError } from "../utils/app-error.js";
import { validateAnswers, type AnswersValidation, type EngineQuestion } from "./questionnaire-engine.js";
import { summaryOf, type QuestionnaireDTO, type QuestionnaireRepository, type QuestionnaireSummary, type SegmentDTO } from "./questionnaire.types.js";

export const UNIVERSAL_SLUG = "universal";

export interface SegmentQuestionnaire {
  segment: Omit<SegmentDTO, "questionnaire">;
  /** Na ordem de exibição: o universal e, se houver, o módulo do segmento. */
  questionnaires: QuestionnaireDTO[];
}

export function createQuestionnaireService(repo: QuestionnaireRepository) {
  async function universal(): Promise<QuestionnaireDTO> {
    const u = await repo.findQuestionnaire(UNIVERSAL_SLUG);
    if (!u) throw new AppError("Questionário universal não cadastrado. Rode o seed do banco.", 500, "QUESTIONNAIRE_NOT_SEEDED");
    return u;
  }

  async function forSegment(segmentSlug: string): Promise<SegmentQuestionnaire> {
    const segments = await repo.listSegments();
    const seg = segments.find((s) => s.slug === segmentSlug);
    if (!seg) throw new AppError(`Segmento não encontrado: ${segmentSlug}`, 404, "SEGMENT_NOT_FOUND");
    const partes = [await universal()];
    if (seg.questionnaire) {
      const modulo = await repo.findQuestionnaire(seg.questionnaire.slug);
      if (modulo) partes.push(modulo);
    }
    const { questionnaire: _q, ...segment } = seg;
    return { segment, questionnaires: partes };
  }

  return {
    listSegments: (): Promise<SegmentDTO[]> => repo.listSegments(),

    async listQuestionnaires(): Promise<QuestionnaireSummary[]> {
      return (await repo.listQuestionnaires()).map(summaryOf);
    },

    async getQuestionnaire(slug: string): Promise<QuestionnaireDTO> {
      const q = await repo.findQuestionnaire(slug);
      if (!q) throw new AppError(`Questionário não encontrado: ${slug}`, 404, "QUESTIONNAIRE_NOT_FOUND");
      return q;
    },

    forSegment,

    /** Valida respostas contra o questionário completo do segmento (universal + módulo). */
    async evaluate(segmentSlug: string, answers: Answers): Promise<AnswersValidation> {
      const { questionnaires } = await forSegment(segmentSlug);
      const perguntas: EngineQuestion[] = questionnaires.flatMap((q) =>
        q.sections.flatMap((s) =>
          s.questions.map((p) => ({ key: p.key, title: p.title, type: p.type, required: p.required, options: p.options ?? undefined, showIf: p.showIf ?? undefined })),
        ),
      );
      return validateAnswers(perguntas, answers);
    },
  };
}

export type QuestionnaireService = ReturnType<typeof createQuestionnaireService>;
