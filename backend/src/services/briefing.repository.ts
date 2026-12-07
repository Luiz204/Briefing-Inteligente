// Acesso aos briefings: banco (Prisma) e memória (testes).
import { randomUUID } from "node:crypto";
import { Prisma, type PrismaClient } from "../generated/prisma/client.js";
import { AppError } from "../utils/app-error.js";

export type BriefingStatus = "CREATED" | "IN_PROGRESS" | "SUBMITTED" | "EXPIRED";

export interface BriefingRecord {
  id: string;
  clientName: string;
  companyName: string;
  email: string | null;
  phone: string | null;
  segment: { slug: string; name: string } | null;
  publicTokenHash: string;
  status: BriefingStatus;
  linkExpiresAt: Date | null;
  questionnaireSnapshot: unknown;
  answers: unknown;
  createdAt: Date;
  startedAt: Date | null;
  submittedAt: Date | null;
}

export interface NewBriefing {
  clientName: string;
  companyName: string;
  email: string | null;
  phone: string | null;
  segmentSlug: string;
  publicTokenHash: string;
  linkExpiresAt: Date | null;
  questionnaireSnapshot: unknown;
}

export type BriefingPatch = Partial<Pick<BriefingRecord, "status" | "answers" | "startedAt" | "submittedAt" | "publicTokenHash" | "linkExpiresAt">>;

export interface BriefingRepository {
  create(data: NewBriefing): Promise<BriefingRecord>;
  list(): Promise<BriefingRecord[]>;
  findById(id: string): Promise<BriefingRecord | null>;
  findByTokenHash(hash: string): Promise<BriefingRecord | null>;
  update(id: string, patch: BriefingPatch): Promise<BriefingRecord>;
}

/* ------------------------------ Prisma ------------------------------ */

const incluir = { segment: { select: { slug: true, name: true } } } as const;
const jsonOuNulo = (v: unknown) => (v === undefined ? undefined : v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue));

export class PrismaBriefingRepository implements BriefingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(d: NewBriefing): Promise<BriefingRecord> {
    const segmento = await this.prisma.segment.findUnique({ where: { slug: d.segmentSlug }, select: { id: true } });
    if (!segmento) throw new AppError(`Segmento não encontrado: ${d.segmentSlug}`, 404, "SEGMENT_NOT_FOUND");
    return this.prisma.briefing.create({
      data: {
        clientName: d.clientName,
        companyName: d.companyName,
        email: d.email,
        phone: d.phone,
        segmentId: segmento.id,
        publicTokenHash: d.publicTokenHash,
        linkExpiresAt: d.linkExpiresAt,
        questionnaireSnapshot: d.questionnaireSnapshot as Prisma.InputJsonValue,
      },
      include: incluir,
    });
  }
  list() {
    return this.prisma.briefing.findMany({ include: incluir, orderBy: { createdAt: "desc" } });
  }
  findById(id: string) {
    return this.prisma.briefing.findUnique({ where: { id }, include: incluir });
  }
  findByTokenHash(hash: string) {
    return this.prisma.briefing.findUnique({ where: { publicTokenHash: hash }, include: incluir });
  }
  update(id: string, p: BriefingPatch) {
    const { answers, ...resto } = p;
    return this.prisma.briefing.update({ where: { id }, data: { ...resto, answers: jsonOuNulo(answers) }, include: incluir });
  }
}

/* ------------------------------ Memória ------------------------------ */

export class InMemoryBriefingRepository implements BriefingRepository {
  readonly briefings: BriefingRecord[] = [];
  constructor(private readonly segments: readonly { slug: string; name: string }[]) {}

  async create(d: NewBriefing): Promise<BriefingRecord> {
    const seg = this.segments.find((s) => s.slug === d.segmentSlug);
    if (!seg) throw new AppError(`Segmento não encontrado: ${d.segmentSlug}`, 404, "SEGMENT_NOT_FOUND");
    const b: BriefingRecord = {
      id: randomUUID(),
      clientName: d.clientName,
      companyName: d.companyName,
      email: d.email,
      phone: d.phone,
      segment: { slug: seg.slug, name: seg.name },
      publicTokenHash: d.publicTokenHash,
      status: "CREATED",
      linkExpiresAt: d.linkExpiresAt,
      questionnaireSnapshot: structuredClone(d.questionnaireSnapshot),
      answers: null,
      createdAt: new Date(),
      startedAt: null,
      submittedAt: null,
    };
    this.briefings.push(b);
    return structuredClone(b);
  }
  async list() {
    return [...this.briefings].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((b) => structuredClone(b));
  }
  async findById(id: string) {
    const b = this.briefings.find((x) => x.id === id);
    return b ? structuredClone(b) : null;
  }
  async findByTokenHash(hash: string) {
    const b = this.briefings.find((x) => x.publicTokenHash === hash);
    return b ? structuredClone(b) : null;
  }
  async update(id: string, p: BriefingPatch) {
    const b = this.briefings.find((x) => x.id === id);
    if (!b) throw new AppError("Briefing não encontrado.", 404, "BRIEFING_NOT_FOUND");
    Object.assign(b, structuredClone(p));
    return structuredClone(b);
  }
}
