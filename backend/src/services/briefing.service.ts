// Briefings (área administrativa): criação com snapshot e link público, consulta e novo link.
import type { CreateBriefingBody } from "../schemas/briefing.schema.js";
import { AppError } from "../utils/app-error.js";
import { generateToken, hashToken } from "../utils/tokens.js";
import type { BriefingRecord, BriefingRepository, BriefingStatus } from "./briefing.repository.js";
import type { QuestionnaireService } from "./questionnaire.service.js";
import { buildAnswersView } from "./briefing-answers.js";
import { buildSnapshot, parseSnapshot, snapshotSummary } from "./snapshot.js";

export interface BriefingOptions {
  /** Validade dos links, em dias (0 = sem prazo). */
  linkTtlDays: number;
  /** Endereço do frontend (onde fica a página /responder). */
  publicAppUrl: string;
  /** Situação da análise por IA de cada briefing (lista). */
  analysisStates?: (ids: string[]) => Promise<Map<string, string>>;
  now?: () => Date;
}

export type LinkState = "valid" | "expired" | "submitted";

/** Status considerando a validade do link: um briefing aberto com link vencido aparece como EXPIRED. */
export function effectiveStatus(b: Pick<BriefingRecord, "status" | "linkExpiresAt">, now: Date): BriefingStatus {
  if ((b.status === "CREATED" || b.status === "IN_PROGRESS") && b.linkExpiresAt && b.linkExpiresAt <= now) return "EXPIRED";
  return b.status;
}

export function linkState(status: BriefingStatus): LinkState {
  return status === "SUBMITTED" ? "submitted" : status === "EXPIRED" ? "expired" : "valid";
}

/** Link enviado ao cliente. O token vai no fragmento (#), que o navegador nunca envia a servidores nem a logs de acesso. */
export function publicLinkUrl(publicAppUrl: string, token: string): string {
  return `${publicAppUrl}/responder#t=${token}`;
}

export function createBriefingService(repo: BriefingRepository, questionnaires: QuestionnaireService, opts: BriefingOptions) {
  const agora = opts.now ?? (() => new Date());

  function novoLink() {
    const token = generateToken();
    const expiresAt = opts.linkTtlDays > 0 ? new Date(agora().getTime() + opts.linkTtlDays * 86_400_000) : null;
    return { token, hash: hashToken(token), expiresAt };
  }

  /** Visão do administrador. Nunca inclui o hash do token nem o token. */
  function toSummary(b: BriefingRecord) {
    const status = effectiveStatus(b, agora());
    return {
      id: b.id,
      clientName: b.clientName,
      companyName: b.companyName,
      segment: b.segment,
      status,
      linkState: linkState(status),
      linkExpiresAt: b.linkExpiresAt?.toISOString() ?? null,
      createdAt: b.createdAt.toISOString(),
      submittedAt: b.submittedAt?.toISOString() ?? null,
    };
  }

  function toDetail(b: BriefingRecord) {
    const snapshot = parseSnapshot(b.questionnaireSnapshot);
    const respostas = b.answers && typeof b.answers === "object" ? Object.keys(b.answers).length : 0;
    return {
      ...toSummary(b),
      email: b.email,
      phone: b.phone,
      startedAt: b.startedAt?.toISOString() ?? null,
      answeredQuestions: respostas,
      questionnaire: snapshotSummary(snapshot),
    };
  }

  async function buscar(id: string) {
    const b = await repo.findById(id);
    if (!b) throw new AppError("Briefing não encontrado.", 404, "BRIEFING_NOT_FOUND");
    return b;
  }

  return {
    async create(input: CreateBriefingBody) {
      // Universal + módulo do segmento ("Outros" fica só com o universal); 404 se o segmento não existe.
      const fonte = await questionnaires.forSegment(input.segmentSlug);
      const snapshot = buildSnapshot(fonte, agora());
      const link = novoLink();
      const b = await repo.create({
        clientName: input.clientName,
        companyName: input.companyName,
        email: input.email ?? null,
        phone: input.phone ?? null,
        segmentSlug: input.segmentSlug,
        publicTokenHash: link.hash,
        linkExpiresAt: link.expiresAt,
        questionnaireSnapshot: snapshot,
      });
      return { briefing: toDetail(b), publicLink: { url: publicLinkUrl(opts.publicAppUrl, link.token), expiresAt: link.expiresAt?.toISOString() ?? null } };
    },

    async list() {
      const lista = await repo.list();
      const estados = opts.analysisStates ? await opts.analysisStates(lista.map((b) => b.id)) : new Map<string, string>();
      return lista.map((b) => ({ ...toSummary(b), analysisState: estados.get(b.id) ?? "NOT_ANALYZED" }));
    },

    async get(id: string) {
      return toDetail(await buscar(id));
    },

    /**
     * Respostas para revisão (somente leitura), interpretadas pelo snapshot do briefing.
     * Rascunhos também podem ser consultados: `status` indica se as respostas já foram enviadas.
     */
    async getAnswers(id: string) {
      const b = await buscar(id);
      const snapshot = parseSnapshot(b.questionnaireSnapshot);
      const status = effectiveStatus(b, agora());
      return {
        briefing: {
          id: b.id,
          clientName: b.clientName,
          companyName: b.companyName,
          email: b.email,
          phone: b.phone,
          segment: b.segment ?? snapshot.segment,
          status,
          createdAt: b.createdAt.toISOString(),
          startedAt: b.startedAt?.toISOString() ?? null,
          submittedAt: b.submittedAt?.toISOString() ?? null,
        },
        snapshot: snapshotSummary(snapshot),
        ...buildAnswersView(snapshot, b.answers),
      };
    },

    /**
     * Gera um novo link (o anterior deixa de valer). Para briefing já enviado, exige reopen=true:
     * o cliente volta a poder editar as respostas já enviadas.
     */
    async regenerateLink(id: string, reopen: boolean) {
      const b = await buscar(id);
      const status = effectiveStatus(b, agora());
      if (status === "SUBMITTED" && !reopen) {
        throw new AppError("Este briefing já foi enviado. Confirme a reabertura para gerar um novo link.", 409, "BRIEFING_SUBMITTED");
      }
      const link = novoLink();
      const temRespostas = !!b.answers && typeof b.answers === "object" && Object.keys(b.answers).length > 0;
      const atualizado = await repo.update(b.id, {
        publicTokenHash: link.hash,
        linkExpiresAt: link.expiresAt,
        status: temRespostas ? "IN_PROGRESS" : "CREATED",
        submittedAt: null,
      });
      return { briefing: toDetail(atualizado), publicLink: { url: publicLinkUrl(opts.publicAppUrl, link.token), expiresAt: link.expiresAt?.toISOString() ?? null } };
    },
  };
}
export type BriefingService = ReturnType<typeof createBriefingService>;
