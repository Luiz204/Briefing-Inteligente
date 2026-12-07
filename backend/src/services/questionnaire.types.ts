// Formatos devolvidos pela API de questionários.
import type { Condition, QuestionOption, QuestionType } from "../schemas/questionnaire.schema.js";

export interface QuestionDTO {
  key: string;
  title: string;
  description: string | null;
  type: QuestionType;
  required: boolean;
  order: number;
  options: QuestionOption[] | null;
  showIf: Condition | null;
}

export interface SectionDTO {
  key: string;
  title: string;
  description: string | null;
  order: number;
  questions: QuestionDTO[];
}

export interface QuestionnaireStats {
  sections: number;
  questions: number;
  required: number;
  conditional: number;
}

export interface QuestionnaireDTO {
  slug: string;
  title: string;
  description: string | null;
  kind: "UNIVERSAL" | "SEGMENT";
  version: number;
  segment: { slug: string; name: string } | null;
  stats: QuestionnaireStats;
  sections: SectionDTO[];
}

export type QuestionnaireSummary = Omit<QuestionnaireDTO, "sections">;

export interface SegmentDTO {
  slug: string;
  name: string;
  description: string | null;
  /** Módulo específico do segmento (nulo quando o segmento usa só o questionário universal). */
  questionnaire: QuestionnaireSummary | null;
}

/** Fonte dos questionários: o banco (Prisma) ou as definições em memória (testes). */
export interface QuestionnaireRepository {
  listSegments(): Promise<SegmentDTO[]>;
  listQuestionnaires(): Promise<QuestionnaireDTO[]>;
  findQuestionnaire(slug: string): Promise<QuestionnaireDTO | null>;
}

export function statsOf(sections: SectionDTO[]): QuestionnaireStats {
  const qs = sections.flatMap((s) => s.questions);
  return {
    sections: sections.length,
    questions: qs.length,
    required: qs.filter((q) => q.required).length,
    conditional: qs.filter((q) => q.showIf !== null).length,
  };
}

export function summaryOf(q: QuestionnaireDTO): QuestionnaireSummary {
  const { sections: _sections, ...resumo } = q;
  return resumo;
}
