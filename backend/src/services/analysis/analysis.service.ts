// Análise de requisitos por IA: inicia (em segundo plano), consulta o histórico, registra a revisão do
// administrador e as correções. Nunca altera as respostas do cliente nem o resultado gravado pela IA.
import {
  analysisReviewSchema,
  EDITABLE_FIELDS,
  REVIEWABLE_GROUPS,
  type AnalysisResult,
  type AnalysisReview,
  type ReviewableGroup,
} from "../../schemas/analysis.schema.js";
import { AppError } from "../../utils/app-error.js";
import { AiError, type AiProvider } from "../ai/provider.js";
import type { BriefingRepository } from "../briefing.repository.js";
import { effectiveStatus } from "../briefing.service.js";
import { parseSnapshot } from "../snapshot.js";
import type { AnalysisRecord, AnalysisRepository } from "./analysis.repository.js";
import { buildAnalysisContext, citableKeys } from "./context.js";
import { ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserMessage } from "./prompt.js";
import { validateAnalysisOutput } from "./validate.js";
import { analysisResultSchema } from "../../schemas/analysis.schema.js";

/** Situação da análise do briefing (independente do status de envio do formulário). */
export type AnalysisState = "NOT_ANALYZED" | "PROCESSING" | "COMPLETED" | "FAILED" | "REVIEWED";

export function analysisStateOf(latest: Pick<AnalysisRecord, "status" | "reviewedAt"> | undefined): AnalysisState {
  if (!latest) return "NOT_ANALYZED";
  if (latest.status === "COMPLETED") return latest.reviewedAt ? "REVIEWED" : "COMPLETED";
  return latest.status;
}

export interface AnalysisOptions {
  timeoutMs: number;
  now?: () => Date;
  /** Logs técnicos (sem conteúdo do briefing). Desligado nos testes. */
  log?: (msg: string) => void;
}

const PRIORIDADES = new Set(["HIGH", "MEDIUM", "LOW"]);

export function createAnalysisService(deps: { briefings: BriefingRepository; analyses: AnalysisRepository; provider: AiProvider }, opts: AnalysisOptions) {
  const agora = opts.now ?? (() => new Date());
  const log = opts.log ?? (() => {});
  const emAndamento = new Set<Promise<void>>();

  async function briefingDe(id: string) {
    const b = await deps.briefings.findById(id);
    if (!b) throw new AppError("Briefing não encontrado.", 404, "BRIEFING_NOT_FOUND");
    return b;
  }

  async function analiseDe(briefingId: string, analysisId: string) {
    const a = await deps.analyses.findById(analysisId);
    if (!a || a.briefingId !== briefingId) throw new AppError("Análise não encontrada.", 404, "ANALYSIS_NOT_FOUND");
    return interrompidaSeTravada(a);
  }

  /** Execução que ficou "processando" além do tempo limite (ex.: servidor reiniciou) passa a falha. */
  async function interrompidaSeTravada(a: AnalysisRecord): Promise<AnalysisRecord> {
    if (a.status !== "PROCESSING" || agora().getTime() - a.startedAt.getTime() <= opts.timeoutMs + 60_000) return a;
    return deps.analyses.update(a.id, { status: "FAILED", errorCode: "TIMEOUT", errorMessage: "A análise foi interrompida antes de terminar. Tente de novo.", completedAt: agora() });
  }

  function resumo(a: AnalysisRecord) {
    return {
      id: a.id,
      version: a.version,
      status: a.status,
      state: analysisStateOf(a),
      provider: a.provider,
      model: a.model,
      startedAt: a.startedAt.toISOString(),
      completedAt: a.completedAt?.toISOString() ?? null,
      reviewedAt: a.reviewedAt?.toISOString() ?? null,
      errorCode: a.errorCode,
      errorMessage: a.errorMessage,
    };
  }

  async function executar(a: AnalysisRecord, system: string, user: string, citaveis: Set<string>) {
    const inicio = Date.now();
    try {
      const resp = await deps.provider.generateStructured({ system, user, schema: analysisResultSchema, timeoutMs: opts.timeoutMs });
      const { result, warnings } = validateAnalysisOutput(resp.output, citaveis);
      await deps.analyses.update(a.id, {
        status: "COMPLETED",
        model: resp.model,
        result,
        usage: { ...resp.usage, durationMs: resp.durationMs, stopReason: resp.stopReason, validationWarnings: warnings },
        completedAt: agora(),
      });
      log(`[analise] briefing=${a.briefingId} versao=${a.version} status=COMPLETED ms=${resp.durationMs} tokens=${resp.usage.inputTokens}/${resp.usage.outputTokens} avisos=${warnings.length}`);
    } catch (e) {
      const erro = e instanceof AiError ? e : new AiError("UNAVAILABLE", e instanceof Error ? e.message : String(e));
      await deps.analyses.update(a.id, {
        status: "FAILED",
        errorCode: erro.code,
        errorMessage: erro.message,
        usage: { durationMs: Date.now() - inicio, detail: erro.detail?.slice(0, 500) ?? null },
        completedAt: agora(),
      });
      log(`[analise] briefing=${a.briefingId} versao=${a.version} status=FAILED codigo=${erro.code} ms=${Date.now() - inicio}`);
    }
  }

  /** Item revisável do resultado, com o grupo a que pertence. */
  function itemDo(result: AnalysisResult, itemId: string): { group: ReviewableGroup } | null {
    for (const g of REVIEWABLE_GROUPS) if ((result[g] as { id: string }[]).some((i) => i.id === itemId)) return { group: g };
    return null;
  }

  return {
    /** Espera as análises em segundo plano terminarem (usado nos testes e no desligamento). */
    async waitForIdle(): Promise<void> {
      while (emAndamento.size) await Promise.all([...emAndamento]);
    },

    async start(briefingId: string) {
      const b = await briefingDe(briefingId);
      if (effectiveStatus(b, agora()) !== "SUBMITTED") {
        throw new AppError("A análise fica disponível depois que o cliente enviar as respostas.", 409, "BRIEFING_NOT_SUBMITTED");
      }
      const [ultima] = await deps.analyses.listByBriefing(briefingId);
      if (ultima && (await interrompidaSeTravada(ultima)).status === "PROCESSING") {
        throw new AppError("Já existe uma análise em andamento para este briefing.", 409, "ANALYSIS_IN_PROGRESS");
      }
      const snapshot = parseSnapshot(b.questionnaireSnapshot);
      const correcoes = await deps.analyses.listCorrections(briefingId);
      const { context, inputHash } = buildAnalysisContext({ companyName: b.companyName, snapshot, answers: b.answers, corrections: correcoes });
      const a = await deps.analyses.createNext({ briefingId, provider: deps.provider.name, model: deps.provider.model, inputHash });
      const tarefa = executar(a, ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserMessage(context), citableKeys(context)).finally(() => emAndamento.delete(tarefa));
      emAndamento.add(tarefa);
      return resumo(a);
    },

    async list(briefingId: string) {
      await briefingDe(briefingId);
      const lista = await deps.analyses.listByBriefing(briefingId);
      const atualizadas = await Promise.all(lista.map(interrompidaSeTravada));
      return { state: analysisStateOf(atualizadas[0]), analyses: atualizadas.map(resumo) };
    },

    async get(briefingId: string, analysisId: string) {
      const b = await briefingDe(briefingId);
      const a = await analiseDe(briefingId, analysisId);
      const snapshot = parseSnapshot(b.questionnaireSnapshot);
      const correcoes = await deps.analyses.listCorrections(briefingId);
      // Títulos das perguntas e textos das correções citadas como fonte (para exibir a origem de cada informação).
      const fontes: Record<string, string> = {};
      for (const q of snapshot.questionnaires) for (const s of q.sections) for (const p of s.questions) fontes[p.key] = p.title;
      correcoes.forEach((c, i) => { fontes[`correcao.${i + 1}`] = `Correção do administrador: ${c.text}`; });
      return {
        ...resumo(a),
        result: a.result,
        review: analysisReviewSchema.parse(a.review ?? {}),
        validationWarnings: (a.usage as { validationWarnings?: unknown } | null)?.validationWarnings ?? [],
        sourceTitles: fontes,
      };
    },

    /** Decisão, edição ou observação do administrador sobre um item. O resultado da IA não é alterado. */
    async reviewItem(briefingId: string, analysisId: string, itemId: string, body: { decision?: "PENDING" | "APPROVED" | "REJECTED"; edits?: Record<string, string>; note?: string }, adminId: string) {
      const a = await analiseDe(briefingId, analysisId);
      if (a.status !== "COMPLETED") throw new AppError("Só é possível revisar uma análise concluída.", 409, "ANALYSIS_NOT_COMPLETED");
      if (a.reviewedAt) throw new AppError("A revisão desta análise foi concluída. Reabra a revisão para alterar.", 409, "REVIEW_CLOSED");
      const result = analysisResultSchema.parse(a.result);
      const item = itemDo(result, itemId);
      if (!item) throw new AppError("Item não encontrado nesta análise.", 404, "ITEM_NOT_FOUND");
      for (const [campo, valor] of Object.entries(body.edits ?? {})) {
        if (!EDITABLE_FIELDS[item.group].includes(campo)) throw new AppError(`O campo "${campo}" não pode ser editado neste item.`, 422, "FIELD_NOT_EDITABLE");
        if (campo === "priority" && !PRIORIDADES.has(valor)) throw new AppError("Prioridade inválida (HIGH, MEDIUM ou LOW).", 422, "INVALID_PRIORITY");
      }
      const review: AnalysisReview = analysisReviewSchema.parse(a.review ?? {});
      const atual = review.items[itemId];
      review.items[itemId] = {
        decision: body.decision ?? atual?.decision ?? "PENDING",
        edits: { ...(atual?.edits ?? {}), ...(body.edits ?? {}) },
        ...(body.note !== undefined ? { note: body.note } : atual?.note !== undefined ? { note: atual.note } : {}),
        updatedAt: agora().toISOString(),
        updatedBy: adminId,
      };
      await deps.analyses.update(a.id, { review });
      return { itemId, review: review.items[itemId] };
    },

    /** Conclui (ou reabre) a revisão da análise pelo administrador. */
    async setReviewStatus(briefingId: string, analysisId: string, reviewed: boolean, generalNote: string | undefined, adminId: string) {
      const a = await analiseDe(briefingId, analysisId);
      if (a.status !== "COMPLETED") throw new AppError("Só é possível revisar uma análise concluída.", 409, "ANALYSIS_NOT_COMPLETED");
      const review = analysisReviewSchema.parse(a.review ?? {});
      if (generalNote !== undefined) review.generalNote = generalNote;
      const atualizada = await deps.analyses.update(a.id, { review, reviewedAt: reviewed ? agora() : null, reviewedById: reviewed ? adminId : null });
      return resumo(atualizada);
    },

    async addCorrection(briefingId: string, body: { questionKey?: string | undefined; text: string }, adminId: string) {
      const b = await briefingDe(briefingId);
      if (body.questionKey) {
        const snapshot = parseSnapshot(b.questionnaireSnapshot);
        const existe = snapshot.questionnaires.some((q) => q.sections.some((s) => s.questions.some((p) => p.key === body.questionKey)));
        if (!existe) throw new AppError("Pergunta não encontrada no questionário deste briefing.", 422, "QUESTION_NOT_FOUND");
      }
      const c = await deps.analyses.addCorrection({ briefingId, questionKey: body.questionKey ?? null, text: body.text, createdById: adminId });
      return { ...c, createdAt: c.createdAt.toISOString() };
    },

    async listCorrections(briefingId: string) {
      await briefingDe(briefingId);
      return (await deps.analyses.listCorrections(briefingId)).map((c, i) => ({ ...c, sourceKey: `correcao.${i + 1}`, createdAt: c.createdAt.toISOString() }));
    },

    /** Situação da análise de cada briefing (lista de briefings). */
    async states(ids: string[]): Promise<Map<string, AnalysisState>> {
      const ultimas = await deps.analyses.latestByBriefings(ids);
      return new Map(ids.map((id) => [id, analysisStateOf(ultimas.get(id))]));
    },
  };
}
export type AnalysisService = ReturnType<typeof createAnalysisService>;
