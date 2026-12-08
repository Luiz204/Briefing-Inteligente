// Acesso às análises e às correções do administrador: banco (Prisma) e memória (testes).
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "../../generated/prisma/client.js";

export type AnalysisStatus = "PROCESSING" | "COMPLETED" | "FAILED";

export interface AnalysisRecord {
  id: string;
  briefingId: string;
  version: number;
  status: AnalysisStatus;
  provider: string;
  model: string;
  result: unknown;
  review: unknown;
  reviewedAt: Date | null;
  reviewedById: string | null;
  inputHash: string | null;
  usage: unknown;
  errorCode: string | null;
  errorMessage: string | null;
  startedAt: Date;
  completedAt: Date | null;
}

export type AnalysisPatch = Partial<Pick<AnalysisRecord, "status" | "model" | "result" | "review" | "reviewedAt" | "reviewedById" | "usage" | "errorCode" | "errorMessage" | "completedAt">>;

export interface CorrectionRecord {
  id: string;
  briefingId: string;
  questionKey: string | null;
  text: string;
  createdAt: Date;
  createdBy: string | null;
}

export interface AnalysisRepository {
  /** Cria a próxima versão (1, 2, 3...) do briefing. */
  createNext(data: { briefingId: string; provider: string; model: string; inputHash: string }): Promise<AnalysisRecord>;
  update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord>;
  findById(id: string): Promise<AnalysisRecord | null>;
  /** Versões do briefing, da mais nova para a mais antiga. */
  listByBriefing(briefingId: string): Promise<AnalysisRecord[]>;
  /** Última versão de cada briefing (para a lista de briefings). */
  latestByBriefings(ids: string[]): Promise<Map<string, AnalysisRecord>>;
  addCorrection(data: { briefingId: string; questionKey: string | null; text: string; createdById: string | null }): Promise<CorrectionRecord>;
  listCorrections(briefingId: string): Promise<CorrectionRecord[]>;
}

/* ------------------------------ Prisma ------------------------------ */

const json = (v: unknown) => (v === undefined ? undefined : v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue));

export class PrismaAnalysisRepository implements AnalysisRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createNext(d: { briefingId: string; provider: string; model: string; inputHash: string }) {
    // A unicidade (briefing, versão) no banco impede duas análises com o mesmo número.
    const ultima = await this.prisma.briefingAnalysis.aggregate({ where: { briefingId: d.briefingId }, _max: { version: true } });
    return this.prisma.briefingAnalysis.create({ data: { ...d, version: (ultima._max.version ?? 0) + 1, status: "PROCESSING" } });
  }
  update(id: string, p: AnalysisPatch) {
    const { result, review, usage, ...resto } = p;
    return this.prisma.briefingAnalysis.update({ where: { id }, data: { ...resto, result: json(result), review: json(review), usage: json(usage) } });
  }
  findById(id: string) {
    return this.prisma.briefingAnalysis.findUnique({ where: { id } });
  }
  listByBriefing(briefingId: string) {
    return this.prisma.briefingAnalysis.findMany({ where: { briefingId }, orderBy: { version: "desc" } });
  }
  async latestByBriefings(ids: string[]) {
    if (ids.length === 0) return new Map<string, AnalysisRecord>();
    const linhas = await this.prisma.briefingAnalysis.findMany({
      where: { briefingId: { in: ids } },
      orderBy: [{ briefingId: "asc" }, { version: "desc" }],
      distinct: ["briefingId"],
      select: { id: true, briefingId: true, version: true, status: true, provider: true, model: true, reviewedAt: true, reviewedById: true, inputHash: true, errorCode: true, errorMessage: true, startedAt: true, completedAt: true },
    });
    return new Map(linhas.map((l) => [l.briefingId, { ...l, result: null, review: null, usage: null }]));
  }
  async addCorrection(d: { briefingId: string; questionKey: string | null; text: string; createdById: string | null }) {
    const c = await this.prisma.briefingCorrection.create({ data: d, include: { createdBy: { select: { name: true } } } });
    return { id: c.id, briefingId: c.briefingId, questionKey: c.questionKey, text: c.text, createdAt: c.createdAt, createdBy: c.createdBy?.name ?? null };
  }
  async listCorrections(briefingId: string) {
    const lista = await this.prisma.briefingCorrection.findMany({ where: { briefingId }, orderBy: { createdAt: "asc" }, include: { createdBy: { select: { name: true } } } });
    return lista.map((c) => ({ id: c.id, briefingId: c.briefingId, questionKey: c.questionKey, text: c.text, createdAt: c.createdAt, createdBy: c.createdBy?.name ?? null }));
  }
}

/* ------------------------------ Memória ------------------------------ */

export class InMemoryAnalysisRepository implements AnalysisRepository {
  readonly analyses: AnalysisRecord[] = [];
  readonly corrections: CorrectionRecord[] = [];

  async createNext(d: { briefingId: string; provider: string; model: string; inputHash: string }) {
    const versao = Math.max(0, ...this.analyses.filter((a) => a.briefingId === d.briefingId).map((a) => a.version)) + 1;
    const a: AnalysisRecord = {
      id: randomUUID(), briefingId: d.briefingId, version: versao, status: "PROCESSING", provider: d.provider, model: d.model,
      result: null, review: null, reviewedAt: null, reviewedById: null, inputHash: d.inputHash, usage: null,
      errorCode: null, errorMessage: null, startedAt: new Date(), completedAt: null,
    };
    this.analyses.push(a);
    return structuredClone(a);
  }
  async update(id: string, p: AnalysisPatch) {
    const a = this.analyses.find((x) => x.id === id);
    if (!a) throw new Error("análise não encontrada");
    Object.assign(a, structuredClone(p));
    return structuredClone(a);
  }
  async findById(id: string) {
    const a = this.analyses.find((x) => x.id === id);
    return a ? structuredClone(a) : null;
  }
  async listByBriefing(briefingId: string) {
    return this.analyses.filter((a) => a.briefingId === briefingId).sort((a, b) => b.version - a.version).map((a) => structuredClone(a));
  }
  async latestByBriefings(ids: string[]) {
    const m = new Map<string, AnalysisRecord>();
    for (const id of ids) {
      const [ultima] = await this.listByBriefing(id);
      if (ultima) m.set(id, ultima);
    }
    return m;
  }
  async addCorrection(d: { briefingId: string; questionKey: string | null; text: string; createdById: string | null }) {
    const c: CorrectionRecord = { id: randomUUID(), briefingId: d.briefingId, questionKey: d.questionKey, text: d.text, createdAt: new Date(), createdBy: d.createdById };
    this.corrections.push(c);
    return structuredClone(c);
  }
  async listCorrections(briefingId: string) {
    return this.corrections.filter((c) => c.briefingId === briefingId).map((c) => structuredClone(c));
  }
}
