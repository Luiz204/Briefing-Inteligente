// Acesso do cliente pelo link público: abre o questionário (do snapshot), salva rascunho e envia as respostas.
import type { Answers } from "../schemas/questionnaire.schema.js";
import { AppError } from "../utils/app-error.js";
import { hashToken, isTokenFormat, sameHash } from "../utils/tokens.js";
import type { BriefingRecord, BriefingRepository } from "./briefing.repository.js";
import { effectiveStatus } from "./briefing.service.js";
import { validateAnswers, type AnswerError } from "./questionnaire-engine.js";
import { parseSnapshot, snapshotQuestions } from "./snapshot.js";

const LINK_INVALIDO = () => new AppError("Link inválido. Confira o endereço recebido ou peça um novo link.", 404, "LINK_NOT_FOUND");

export function createPublicBriefingService(repo: BriefingRepository, opts: { now?: () => Date } = {}) {
  const agora = opts.now ?? (() => new Date());

  /** Briefing do token, só se ainda pode receber respostas. Link vencido é gravado como EXPIRED. */
  async function abrirParaResponder(token: unknown): Promise<BriefingRecord> {
    if (!isTokenFormat(token)) throw LINK_INVALIDO();
    const hash = hashToken(token);
    const b = await repo.findByTokenHash(hash);
    if (!b || !sameHash(b.publicTokenHash, hash)) throw LINK_INVALIDO();
    const status = effectiveStatus(b, agora());
    if (status === "EXPIRED") {
      if (b.status !== "EXPIRED") await repo.update(b.id, { status: "EXPIRED" });
      throw new AppError("Este link expirou. Peça um novo link a quem enviou o questionário.", 410, "LINK_EXPIRED");
    }
    if (status === "SUBMITTED") throw new AppError("Este questionário já foi enviado. Obrigado!", 409, "BRIEFING_SUBMITTED");
    return b;
  }

  function respostasSalvas(b: BriefingRecord): Answers {
    return b.answers && typeof b.answers === "object" && !Array.isArray(b.answers) ? (b.answers as Answers) : {};
  }

  function validar(b: BriefingRecord, answers: Answers) {
    return validateAnswers(snapshotQuestions(parseSnapshot(b.questionnaireSnapshot)), answers);
  }

  function recusar(errors: AnswerError[]): never {
    throw new AppError("Algumas respostas não são válidas.", 422, "INVALID_ANSWERS", errors);
  }

  /** Perguntas que não existem no snapshot: o cliente não pode alterar a estrutura do questionário. */
  function recusarPerguntasDesconhecidas(errors: AnswerError[]): void {
    const desconhecidas = errors.filter((e) => e.code === "UNKNOWN_QUESTION");
    if (desconhecidas.length) recusar(desconhecidas);
  }

  /** Resultado do motor no formato devolvido ao formulário (sem as respostas, que o navegador já tem). */
  function avaliacao(r: ReturnType<typeof validateAnswers>) {
    return { visibleQuestions: r.visibleQuestions, requiredQuestions: r.requiredQuestions, ignored: r.ignored, errors: r.errors };
  }

  return {
    /** Só o necessário para mostrar o questionário: sem id, e-mail, telefone, hashes ou dados do administrador. */
    async open(token: unknown) {
      const b = await abrirParaResponder(token);
      const snapshot = parseSnapshot(b.questionnaireSnapshot);
      return {
        briefing: {
          clientName: b.clientName,
          companyName: b.companyName,
          segment: snapshot.segment.name,
          status: b.status,
          linkExpiresAt: b.linkExpiresAt?.toISOString() ?? null,
        },
        questionnaires: snapshot.questionnaires.map((q) => ({ title: q.title, kind: q.kind, sections: q.sections })),
        answers: respostasSalvas(b),
        // Perguntas visíveis com as respostas salvas, calculadas pelo motor (o formulário não reimplementa as regras).
        evaluation: (({ visibleQuestions, requiredQuestions }) => ({ visibleQuestions, requiredQuestions }))(validar(b, respostasSalvas(b))),
      };
    },

    /** Avalia respostas em andamento, sem gravar: perguntas visíveis, obrigatórias visíveis e erros por pergunta. */
    async evaluate(token: unknown, answers: Answers) {
      const b = await abrirParaResponder(token);
      const r = validar(b, answers);
      recusarPerguntasDesconhecidas(r.errors);
      return avaliacao(r);
    },

    /**
     * Rascunho (salvamento automático): grava as respostas válidas das perguntas visíveis, sem cobrar obrigatórias.
     * Valores inválidos (ex.: e-mail pela metade) não impedem salvar o resto: ficam de fora e voltam em `errors`.
     * Perguntas que não existem no snapshot recusam o pedido inteiro (422).
     */
    async saveDraft(token: unknown, answers: Answers) {
      const b = await abrirParaResponder(token);
      const r = validar(b, answers);
      recusarPerguntasDesconhecidas(r.errors);
      const salvoEm = agora();
      const salvo = await repo.update(b.id, { answers: r.answers, status: "IN_PROGRESS", startedAt: b.startedAt ?? salvoEm });
      return {
        status: salvo.status,
        savedAt: salvoEm.toISOString(),
        savedAnswers: Object.keys(r.answers).length,
        ...avaliacao({ ...r, errors: r.errors.filter((e) => e.code !== "REQUIRED") }),
      };
    },

    /** Envio final: valida tudo (tipos, opções, obrigatórias visíveis) com o motor e encerra o briefing. */
    async submit(token: unknown, answers: Answers) {
      const b = await abrirParaResponder(token);
      const r = validar(b, answers);
      if (!r.valid) recusar(r.errors);
      const enviadoEm = agora();
      await repo.update(b.id, { answers: r.answers, status: "SUBMITTED", submittedAt: enviadoEm, startedAt: b.startedAt ?? enviadoEm });
      return { status: "SUBMITTED" as const, submittedAt: enviadoEm.toISOString() };
    },
  };
}
export type PublicBriefingService = ReturnType<typeof createPublicBriefingService>;
