// Implementações do repositório de questionários: banco (Prisma) e memória (definições, usado nos testes).
import { z } from "zod";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { SegmentSeed } from "../data/segments.js";
import { conditionSchema, questionOptionSchema, type QuestionnaireDefinition } from "../schemas/questionnaire.schema.js";
import {
  statsOf,
  summaryOf,
  type QuestionnaireDTO,
  type QuestionnaireRepository,
  type SectionDTO,
  type SegmentDTO,
} from "./questionnaire.types.js";

const optionsJson = z.array(questionOptionSchema).nullable();
const showIfJson = conditionSchema.nullable();

/* ------------------------------ Prisma ------------------------------ */

const incluirConteudo = {
  segment: { select: { slug: true, name: true } },
  sections: {
    orderBy: { order: "asc" },
    include: { questions: { orderBy: { order: "asc" } } },
  },
} as const;

type QuestionnaireRow = Awaited<ReturnType<PrismaClient["questionnaire"]["findFirstOrThrow"]>> & {
  segment: { slug: string; name: string } | null;
  sections: (Awaited<ReturnType<PrismaClient["questionnaireSection"]["findFirstOrThrow"]>> & {
    questions: Awaited<ReturnType<PrismaClient["question"]["findFirstOrThrow"]>>[];
  })[];
};

/** Converte a linha do banco no DTO, validando o JSON de opções e regras. */
export function toDTO(row: QuestionnaireRow): QuestionnaireDTO {
  const sections: SectionDTO[] = row.sections.map((s) => ({
    key: s.key,
    title: s.title,
    description: s.description,
    order: s.order,
    questions: s.questions.map((q) => ({
      key: q.key,
      title: q.title,
      description: q.description,
      type: q.type,
      required: q.required,
      order: q.order,
      options: optionsJson.parse(q.options ?? null),
      showIf: showIfJson.parse(q.showIf ?? null),
    })),
  }));
  return {
    slug: row.slug,
    title: row.title,
    description: row.description,
    kind: row.kind,
    version: row.version,
    segment: row.segment,
    stats: statsOf(sections),
    sections,
  };
}

export class PrismaQuestionnaireRepository implements QuestionnaireRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listQuestionnaires(): Promise<QuestionnaireDTO[]> {
    const rows = await this.prisma.questionnaire.findMany({ include: incluirConteudo, orderBy: [{ kind: "desc" }, { title: "asc" }] });
    return rows.map(toDTO);
  }

  async findQuestionnaire(slug: string): Promise<QuestionnaireDTO | null> {
    const row = await this.prisma.questionnaire.findUnique({ where: { slug }, include: incluirConteudo });
    return row ? toDTO(row) : null;
  }

  async listSegments(): Promise<SegmentDTO[]> {
    const [segments, modulos] = await Promise.all([
      this.prisma.segment.findMany({ orderBy: { name: "asc" } }),
      this.listQuestionnaires(),
    ]);
    return segments.map((s) => {
      const m = modulos.find((q) => q.segment?.slug === s.slug);
      return { slug: s.slug, name: s.name, description: s.description, questionnaire: m ? summaryOf(m) : null };
    });
  }
}

/* ------------------------------ Memória ------------------------------ */

/** Monta o DTO direto da definição (mesmo formato do banco). */
export function definitionToDTO(def: QuestionnaireDefinition, segments: readonly SegmentSeed[]): QuestionnaireDTO {
  const seg = def.segmentSlug ? segments.find((s) => s.slug === def.segmentSlug) : undefined;
  const sections: SectionDTO[] = def.sections.map((s, i) => ({
    key: s.key,
    title: s.title,
    description: s.description ?? null,
    order: i + 1,
    questions: s.questions.map((q, j) => ({
      key: q.key,
      title: q.title,
      description: q.description ?? null,
      type: q.type,
      required: q.required,
      order: j + 1,
      options: q.options ?? null,
      showIf: q.showIf ?? null,
    })),
  }));
  return {
    slug: def.slug,
    title: def.title,
    description: def.description ?? null,
    kind: def.kind,
    version: def.version,
    segment: seg ? { slug: seg.slug, name: seg.name } : null,
    stats: statsOf(sections),
    sections,
  };
}

export class InMemoryQuestionnaireRepository implements QuestionnaireRepository {
  private readonly questionnaires: QuestionnaireDTO[];

  constructor(definitions: readonly QuestionnaireDefinition[], private readonly segments: readonly SegmentSeed[]) {
    this.questionnaires = definitions.map((d) => definitionToDTO(d, segments));
  }

  async listQuestionnaires(): Promise<QuestionnaireDTO[]> {
    return this.questionnaires;
  }

  async findQuestionnaire(slug: string): Promise<QuestionnaireDTO | null> {
    return this.questionnaires.find((q) => q.slug === slug) ?? null;
  }

  async listSegments(): Promise<SegmentDTO[]> {
    return [...this.segments]
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
      .map((s) => {
        const m = this.questionnaires.find((q) => q.segment?.slug === s.slug);
        return { slug: s.slug, name: s.name, description: s.description, questionnaire: m ? summaryOf(m) : null };
      });
  }
}
