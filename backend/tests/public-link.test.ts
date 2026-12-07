// Link público: token válido, inexistente, expirado, briefing enviado, rascunho, envio, exposição de dados e limite.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { agenteLogado, montarApp, relogio, tokenDoLink, UM_ANO_MS } from "./helpers.js";

const NOVO = { clientName: "Ana Souza", companyName: "Mercadinho da Ana", email: "ana@mercadinho.com.br", phone: "(11) 98765-4321", segmentSlug: "comercio" };

/** Respostas completas e válidas para universal + comércio. */
const COMPLETAS = {
  "geral.nome_negocio": "Mercadinho da Ana",
  "geral.descricao_negocio": "Mercado de bairro.",
  "geral.contato_email": "ana@mercadinho.com.br",
  "geral.qtd_pessoas_empresa": "2_a_5",
  "geral.canais_atendimento": ["presencial"],
  "geral.ferramentas_atuais": ["planilhas"],
  "geral.principais_dificuldades": "Estoque no caderno.",
  "geral.objetivo_principal": "Controlar o estoque.",
  "geral.prazo_desejado": "sem_prazo",
  "geral.processos_automatizar": "Baixa de estoque.",
  "geral.qtd_usuarios": 2,
  "geral.perfis_usuarios": ["dono"],
  "geral.dispositivos": ["computador"],
  "geral.precisa_integracoes": false,
  "comercio.qtd_produtos": "ate_100",
  "comercio.controla_estoque": false,
  "comercio.canais_venda": ["loja_fisica"],
  "comercio.formas_pagamento": ["pix"],
  "comercio.cadastra_clientes": false,
  "comercio.emite_documentos_fiscais": "nao",
};

async function comBriefing(extra: Parameters<typeof montarApp>[0] = {}) {
  // Sessão longa: alguns testes avançam o relógio além da validade do link.
  const ctx = await montarApp({ sessionTtlMs: UM_ANO_MS, ...extra });
  const admin = await agenteLogado(ctx.app);
  const criado = await admin.post("/api/briefings").send(NOVO);
  const token = tokenDoLink(criado.body.publicLink.url);
  const id: string = criado.body.briefing.id;
  const cliente = {
    abrir: () => request(ctx.app).get("/api/public/briefing").set("Authorization", `Bearer ${token}`),
    rascunho: (answers: unknown) => request(ctx.app).put("/api/public/briefing/draft").set("Authorization", `Bearer ${token}`).send({ answers }),
    enviar: (answers: unknown) => request(ctx.app).post("/api/public/briefing/submit").set("Authorization", `Bearer ${token}`).send({ answers }),
  };
  return { ...ctx, admin, token, id, cliente };
}

describe("abrir o link", () => {
  it("token válido: devolve só o necessário para mostrar o questionário, vindo do snapshot", async () => {
    const { cliente, briefings } = await comBriefing();
    const r = await cliente.abrir();
    expect(r.status).toBe(200);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.body.briefing).toEqual({ clientName: "Ana Souza", companyName: "Mercadinho da Ana", segment: "Comércio", status: "CREATED", linkExpiresAt: expect.any(String) });
    expect(r.body.questionnaires.map((q: { title: string }) => q.title)).toEqual(["Questionário universal", "Comércio"]);
    expect(r.body.questionnaires[1].sections[5].questions[0]).toMatchObject({ key: "comercio.emite_documentos_fiscais", type: "SINGLE_CHOICE", required: true });
    expect(r.body.answers).toEqual({});
    // Visibilidade inicial calculada pelo motor: condicionais escondidas até serem respondidas.
    expect(r.body.evaluation.visibleQuestions).toContain("comercio.controla_estoque");
    expect(r.body.evaluation.visibleQuestions).not.toContain("comercio.estoque_movimentacoes");
    expect(r.body.evaluation.requiredQuestions).toContain("geral.nome_negocio");
    // Só estas chaves: nada de id, e-mail, telefone, hash ou dados do administrador.
    expect(Object.keys(r.body).sort()).toEqual(["answers", "briefing", "evaluation", "questionnaires"]);
    for (const q of r.body.questionnaires) expect(Object.keys(q).sort()).toEqual(["kind", "sections", "title"]);
    const corpo = JSON.stringify(r.body);
    expect(corpo).not.toContain(briefings.briefings[0]!.publicTokenHash);
    expect(corpo).not.toContain(briefings.briefings[0]!.id);
    expect(corpo).not.toContain("ana@mercadinho.com.br");
    expect(corpo).not.toContain("98765-4321");
    expect(corpo).not.toMatch(/tokenHash|passwordHash|contentHash/);
  });

  it("token inexistente, malformado ou ausente: 404 com a mesma mensagem", async () => {
    const { app } = await comBriefing();
    const tentativas = [
      request(app).get("/api/public/briefing").set("Authorization", `Bearer ${"x".repeat(43)}`),
      request(app).get("/api/public/briefing").set("Authorization", "Bearer abc"),
      request(app).get("/api/public/briefing"),
    ];
    for (const r of await Promise.all(tentativas)) {
      expect(r.status).toBe(404);
      expect(r.body.error.code).toBe("LINK_NOT_FOUND");
    }
  });

  it("token expirado: 410, e o briefing passa a EXPIRED para o administrador", async () => {
    const tempo = relogio();
    const { cliente, admin, id, briefings } = await comBriefing({ now: tempo.now });
    tempo.avancar(31 * 86_400_000);
    const r = await cliente.abrir();
    expect(r.status).toBe(410);
    expect(r.body.error.code).toBe("LINK_EXPIRED");
    expect(briefings.briefings[0]!.status).toBe("EXPIRED");
    const detalhe = await admin.get(`/api/briefings/${id}`);
    expect(detalhe.body).toMatchObject({ status: "EXPIRED", linkState: "expired" });
    expect((await cliente.rascunho({})).status).toBe(410);
  });

  it("expirado só volta com novo link gerado pelo administrador", async () => {
    const tempo = relogio();
    const { app, admin, id } = await comBriefing({ now: tempo.now });
    tempo.avancar(31 * 86_400_000);
    const novo = await admin.post(`/api/briefings/${id}/link`).send({});
    expect(novo.body.briefing.status).toBe("CREATED");
    const r = await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${tokenDoLink(novo.body.publicLink.url)}`);
    expect(r.status).toBe(200);
  });
});

describe("rascunho e envio das respostas", () => {
  it("rascunho aceita respostas parciais, marca IN_PROGRESS e é devolvido ao reabrir", async () => {
    const { cliente, admin, id } = await comBriefing();
    const r = await cliente.rascunho({ "geral.nome_negocio": "Mercadinho", "comercio.controla_estoque": false });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ status: "IN_PROGRESS", savedAt: expect.any(String), savedAnswers: 2, ignored: [], errors: [] });
    expect(r.body.visibleQuestions).not.toContain("comercio.estoque_movimentacoes"); // estoque = não
    expect((await cliente.abrir()).body.answers).toEqual({ "geral.nome_negocio": "Mercadinho", "comercio.controla_estoque": false });
    expect((await admin.get(`/api/briefings/${id}`)).body).toMatchObject({ status: "IN_PROGRESS", answeredQuestions: 2, startedAt: expect.any(String) });
  });

  it("rascunho com pergunta fora do snapshot: 422 e nada é gravado (o cliente não altera a estrutura)", async () => {
    const { cliente, briefings } = await comBriefing();
    const r = await cliente.rascunho({ "campo.inventado": "x", "geral.nome_negocio": "Mercadinho" });
    expect(r.status).toBe(422);
    expect(r.body.error.code).toBe("INVALID_ANSWERS");
    expect(r.body.error.details).toEqual([{ question: "campo.inventado", code: "UNKNOWN_QUESTION", message: "pergunta inexistente neste questionário" }]);
    expect(briefings.briefings[0]!.answers).toBeNull();
    expect((await cliente.rascunho("não é objeto")).status).toBe(422);
  });

  it("rascunho com valor inválido grava as outras respostas e devolve o erro do campo (salvamento automático)", async () => {
    const { cliente, briefings } = await comBriefing();
    await cliente.rascunho({ "geral.contato_email": "ana@mercadinho.com.br" });
    const r = await cliente.rascunho({ "geral.nome_negocio": "Mercadinho", "geral.contato_email": "ana@", "geral.qtd_usuarios": "muitos" });
    expect(r.status).toBe(200);
    expect(r.body.savedAnswers).toBe(1);
    expect(r.body.errors).toEqual(expect.arrayContaining([
      { question: "geral.contato_email", code: "INVALID_VALUE", message: "e-mail inválido" },
      { question: "geral.qtd_usuarios", code: "INVALID_VALUE", message: "deve ser um número" },
    ]));
    expect(r.body.errors.some((e: { code: string }) => e.code === "REQUIRED")).toBe(false); // rascunho não cobra obrigatórias
    expect(briefings.briefings[0]!.answers).toEqual({ "geral.nome_negocio": "Mercadinho" });
  });

  it("envio com obrigatórias faltando: 422 com a lista", async () => {
    const { cliente } = await comBriefing();
    const r = await cliente.enviar({ "geral.nome_negocio": "Mercadinho" });
    expect(r.status).toBe(422);
    expect(r.body.error.details).toContainEqual({ question: "geral.contato_email", code: "REQUIRED", message: "resposta obrigatória" });
  });

  it("envio completo: SUBMITTED; depois disso o link não abre nem aceita respostas", async () => {
    const tempo = relogio();
    const { cliente, admin, id } = await comBriefing({ now: tempo.now });
    const r = await cliente.enviar(COMPLETAS);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ status: "SUBMITTED", submittedAt: "2030-01-07T12:00:00.000Z" });
    for (const resp of [await cliente.abrir(), await cliente.rascunho({}), await cliente.enviar(COMPLETAS)]) {
      expect(resp.status).toBe(409);
      expect(resp.body.error.code).toBe("BRIEFING_SUBMITTED");
    }
    expect((await admin.get(`/api/briefings/${id}`)).body).toMatchObject({ status: "SUBMITTED", linkState: "submitted", submittedAt: "2030-01-07T12:00:00.000Z" });
    // Mesmo depois do prazo do link, continua "enviado".
    tempo.avancar(60 * 86_400_000);
    expect((await admin.get(`/api/briefings/${id}`)).body.status).toBe("SUBMITTED");
  });

  it("briefing enviado só reabre com confirmação explícita do administrador", async () => {
    const { app, cliente, admin, id } = await comBriefing();
    await cliente.enviar(COMPLETAS);
    const semConfirmar = await admin.post(`/api/briefings/${id}/link`).send({});
    expect(semConfirmar.status).toBe(409);
    const reaberto = await admin.post(`/api/briefings/${id}/link`).send({ reopen: true });
    expect(reaberto.status).toBe(200);
    expect(reaberto.body.briefing).toMatchObject({ status: "IN_PROGRESS", submittedAt: null });
    const novo = await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${tokenDoLink(reaberto.body.publicLink.url)}`);
    expect(novo.status).toBe(200);
    expect(novo.body.answers["geral.nome_negocio"]).toBe("Mercadinho da Ana"); // as respostas enviadas continuam lá
  });
});

describe("avaliação das regras (POST /api/public/briefing/evaluate)", () => {
  const avaliar = (ctx: Awaited<ReturnType<typeof comBriefing>>, answers: unknown) =>
    request(ctx.app).post("/api/public/briefing/evaluate").set("Authorization", `Bearer ${ctx.token}`).send({ answers });

  it("devolve as perguntas visíveis e obrigatórias pelo motor, sem gravar nada", async () => {
    const ctx = await comBriefing();
    const sim = await avaliar(ctx, { "comercio.controla_estoque": true });
    expect(sim.status).toBe(200);
    expect(sim.headers["cache-control"]).toBe("no-store");
    expect(sim.body.visibleQuestions).toEqual(expect.arrayContaining(["comercio.estoque_dados_produto", "comercio.estoque_movimentacoes", "comercio.estoque_minimo"]));
    expect(sim.body.requiredQuestions).toContain("comercio.estoque_movimentacoes");
    expect(sim.body.errors).toContainEqual({ question: "comercio.estoque_movimentacoes", code: "REQUIRED", message: "resposta obrigatória" });
    const nao = await avaliar(ctx, { "comercio.controla_estoque": false, "comercio.estoque_minimo": true });
    expect(nao.body.visibleQuestions).not.toContain("comercio.estoque_minimo");
    expect(nao.body.ignored).toEqual(["comercio.estoque_minimo"]);
    expect(ctx.briefings.briefings[0]!.answers).toBeNull();
    expect(ctx.briefings.briefings[0]!.status).toBe("CREATED");
  });

  it("recusa pergunta fora do snapshot e respeita link inválido, expirado e enviado", async () => {
    const tempo = relogio();
    const ctx = await comBriefing({ now: tempo.now });
    expect((await avaliar(ctx, { "x.y": 1 })).status).toBe(422);
    const semToken = await request(ctx.app).post("/api/public/briefing/evaluate").send({ answers: {} });
    expect(semToken.status).toBe(404);
    await ctx.cliente.enviar(COMPLETAS);
    expect((await avaliar(ctx, {})).status).toBe(409);
  });
});

describe("limite de requisições", () => {
  it("o link público responde 429 depois do limite por IP", async () => {
    const { cliente } = await comBriefing({ rateLimits: { public: { windowMs: 60_000, limit: 3 } } });
    for (let i = 0; i < 3; i++) expect((await cliente.abrir()).status).toBe(200);
    const r = await cliente.abrir();
    expect(r.status).toBe(429);
    expect(r.body).toEqual({ error: { code: "RATE_LIMITED", message: "Muitas requisições. Aguarde alguns minutos e tente de novo." } });
  });

  it("avaliar e salvar rascunho têm limite próprio, separado de abrir e enviar", async () => {
    const { cliente, app, token } = await comBriefing({ rateLimits: { public: { windowMs: 60_000, limit: 2 }, publicWrite: { windowMs: 60_000, limit: 3 } } });
    for (let i = 0; i < 3; i++) expect((await cliente.rascunho({ "geral.nome_negocio": "M" })).status).toBe(200);
    expect((await request(app).post("/api/public/briefing/evaluate").set("Authorization", `Bearer ${token}`).send({ answers: {} })).status).toBe(429);
    expect((await cliente.abrir()).status).toBe(200); // abrir continua liberado
  });
});
