// Snapshot dos questionários do briefing: monta a partir do universal + módulo do segmento e converte
// para o formato do motor. As regras condicionais são as do motor existente (questionnaire-engine).
import { createHash } from "node:crypto";
import { briefingSnapshotSchema, SNAPSHOT_SCHEMA_VERSION, type BriefingSnapshot } from "../schemas/snapshot.schema.js";
import { AppError } from "../utils/app-error.js";
import { validateDefinitions, type EngineQuestion } from "./questionnaire-engine.js";
import type { SegmentQuestionnaire } from "./questionnaire.service.js";

/** Copia a estrutura (sem ids internos do banco) e confere que nenhuma pergunta aparece duas vezes. */
export function buildSnapshot(source: SegmentQuestionnaire, createdAt: Date): BriefingSnapshot {
  const questionnaires = source.questionnaires.map((q) => ({
    slug: q.slug,
    title: q.title,
    kind: q.kind,
    version: q.version,
    sections: q.sections.map((s) => ({
      key: s.key,
      title: s.title,
      description: s.description,
      order: s.order,
      questions: s.questions.map((p) => ({
        key: p.key,
        title: p.title,
        description: p.description,
        type: p.type,
        required: p.required,
        order: p.order,
        options: p.options,
        showIf: p.showIf,
      })),
    })),
  }));

  const chaves = questionnaires.flatMap((q) => q.sections.flatMap((s) => s.questions.map((p) => p.key)));
  if (new Set(chaves).size !== chaves.length) throw new AppError("Pergunta repetida entre o questionário universal e o módulo.", 500, "SNAPSHOT_INVALID");

  // A mesma validação usada no seed: tipos, opções e regras (só para perguntas anteriores).
  validateDefinitions(
    questionnaires.map((q) => ({
      slug: q.slug,
      title: q.title,
      kind: q.kind,
      version: q.version,
      ...(q.kind === "SEGMENT" ? { segmentSlug: source.segment.slug } : {}),
      sections: q.sections.map((s) => ({
        key: s.key,
        title: s.title,
        ...(s.description ? { description: s.description } : {}),
        questions: s.questions.map((p) => ({
          key: p.key,
          title: p.title,
          type: p.type,
          required: p.required,
          ...(p.description ? { description: p.description } : {}),
          ...(p.options ? { options: p.options } : {}),
          ...(p.showIf ? { showIf: p.showIf } : {}),
        })),
      })),
    })),
  );

  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    createdAt: createdAt.toISOString(),
    segment: { slug: source.segment.slug, name: source.segment.name },
    contentHash: createHash("sha256").update(JSON.stringify(questionnaires)).digest("hex"),
    questionnaires,
  };
}

/** Lê o snapshot gravado no briefing (JSON do banco), validando o formato. */
export function parseSnapshot(value: unknown): BriefingSnapshot {
  const r = briefingSnapshotSchema.safeParse(value);
  if (!r.success) throw new AppError("A estrutura do questionário deste briefing está corrompida.", 500, "SNAPSHOT_INVALID");
  return r.data;
}

/** Perguntas do snapshot, na ordem de exibição, no formato do motor. */
export function snapshotQuestions(snapshot: BriefingSnapshot): EngineQuestion[] {
  return snapshot.questionnaires.flatMap((q) =>
    q.sections.flatMap((s) =>
      s.questions.map((p) => ({ key: p.key, title: p.title, type: p.type, required: p.required, options: p.options ?? undefined, showIf: p.showIf ?? undefined })),
    ),
  );
}

export function snapshotSummary(snapshot: BriefingSnapshot) {
  return {
    contentHash: snapshot.contentHash,
    createdAt: snapshot.createdAt,
    questionnaires: snapshot.questionnaires.map((q) => {
      const perguntas = q.sections.flatMap((s) => s.questions);
      return { slug: q.slug, title: q.title, kind: q.kind, version: q.version, sections: q.sections.length, questions: perguntas.length, required: perguntas.filter((p) => p.required).length };
    }),
  };
}
