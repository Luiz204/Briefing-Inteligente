// Integração com PostgreSQL de verdade (repositórios Prisma). Roda só com TEST_DATABASE_URL definida
// (use um banco ou branch de testes do Neon, nunca o de produção). Os dados criados são apagados no fim.
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { PrismaAnalysisRepository } from "../../src/services/analysis/analysis.repository.js";
import { PrismaAuthRepository } from "../../src/services/auth.repository.js";
import { FakeAiProvider } from "../fake-ai.js";
import { PrismaBriefingRepository } from "../../src/services/briefing.repository.js";
import { PrismaQuestionnaireRepository } from "../../src/services/questionnaire.repository.js";
import { hashPassword } from "../../src/utils/password.js";
import { hashToken } from "../../src/utils/tokens.js";
import { tokenDoLink } from "../helpers.js";

const url = process.env["TEST_DATABASE_URL"];

describe.skipIf(!url)("integração com PostgreSQL (Prisma)", () => {
  const prisma = url ? new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) }) : (null as never);
  const email = `teste-integracao-${randomBytes(4).toString("hex")}@exemplo.com`;
  const senha = "senha-de-integracao-123";
  const briefingIds: string[] = [];
  let app: ReturnType<typeof createApp>;
  let esperarAnalises: () => Promise<void> = async () => {};

  beforeAll(async () => {
    await prisma.adminUser.create({ data: { name: "Teste de integração", email, passwordHash: await hashPassword(senha) } });
    app = createApp({
      questionnaireRepository: new PrismaQuestionnaireRepository(prisma),
      authRepository: new PrismaAuthRepository(prisma),
      briefingRepository: new PrismaBriefingRepository(prisma),
      analysisRepository: new PrismaAnalysisRepository(prisma),
      aiProvider: new FakeAiProvider(),
      aiTimeoutMs: 60_000,
      onAnalysisService: (svc) => { esperarAnalises = () => svc.waitForIdle(); },
      sessionTtlMs: 3_600_000,
      linkTtlDays: 30,
      publicAppUrl: "http://localhost:5173",
    });
  });

  afterAll(async () => {
    if (!url) return;
    await prisma.briefing.deleteMany({ where: { id: { in: briefingIds } } });
    await prisma.adminUser.deleteMany({ where: { email } }); // apaga as sessões em cascata
    await prisma.$disconnect();
  });

  it("login, criação, link, rascunho, envio e logout gravam certo no banco", async () => {
    const admin = request.agent(app);
    const login = await admin.post("/api/auth/login").send({ email, password: senha });
    expect(login.status).toBe(200);
    const usuario = await prisma.adminUser.findUniqueOrThrow({ where: { email }, include: { sessions: true } });
    expect(usuario.passwordHash).toMatch(/^\$argon2id\$/);
    expect(usuario.sessions).toHaveLength(1);
    expect(usuario.sessions[0]!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const criado = await admin.post("/api/briefings").send({ clientName: "Ana", companyName: "Mercadinho da Ana", segmentSlug: "comercio" });
    expect(criado.status).toBe(201);
    briefingIds.push(criado.body.briefing.id);
    const token = tokenDoLink(criado.body.publicLink.url);

    const linha = await prisma.briefing.findUniqueOrThrow({ where: { id: criado.body.briefing.id }, include: { segment: true } });
    expect(linha.publicTokenHash).toBe(hashToken(token)); // só o hash no banco
    expect(JSON.stringify(linha)).not.toContain(token);
    expect(linha.status).toBe("CREATED");
    expect(linha.segment?.slug).toBe("comercio");
    const snap = linha.questionnaireSnapshot as { questionnaires: { slug: string; version: number }[]; contentHash: string };
    expect(snap.questionnaires.map((q) => q.slug)).toEqual(["universal", "comercio"]);

    const publico = (r: request.Test) => r.set("Authorization", `Bearer ${token}`);
    const aberto = await publico(request(app).get("/api/public/briefing"));
    expect(aberto.status).toBe(200);
    expect(aberto.body.questionnaires).toHaveLength(2);

    expect((await publico(request(app).put("/api/public/briefing/draft")).send({ answers: { "geral.nome_negocio": "Mercadinho" } })).status).toBe(200);
    expect((await prisma.briefing.findUniqueOrThrow({ where: { id: linha.id } })).status).toBe("IN_PROGRESS");

    const faltando = await publico(request(app).post("/api/public/briefing/submit")).send({ answers: { "geral.nome_negocio": "Mercadinho" } });
    expect(faltando.status).toBe(422);

    const lista = await admin.get("/api/briefings");
    expect(lista.body.find((b: { id: string }) => b.id === linha.id)).toMatchObject({ status: "IN_PROGRESS", segment: { name: "Comércio" } });
    expect(JSON.stringify(lista.body)).not.toContain(linha.publicTokenHash);

    const novo = await admin.post(`/api/briefings/${linha.id}/link`).send({});
    expect(novo.status).toBe(200);
    expect((await publico(request(app).get("/api/public/briefing"))).status).toBe(404); // link antigo invalidado

    // Análise por IA (provedor simulado) gravada no banco real: versões, revisão e correções.
    const tokenNovo = tokenDoLink(novo.body.publicLink.url);
    const envio = await request(app).post("/api/public/briefing/submit").set("Authorization", `Bearer ${tokenNovo}`).send({ answers: {
      "geral.nome_negocio": "Mercadinho da Ana", "geral.descricao_negocio": "Mercado de bairro.", "geral.contato_email": "ana@mercadinho.com.br", "geral.qtd_pessoas_empresa": "2_a_5",
      "geral.canais_atendimento": ["presencial"], "geral.ferramentas_atuais": ["planilhas"], "geral.principais_dificuldades": "Estoque no caderno.",
      "geral.objetivo_principal": "Controlar o estoque.", "geral.prazo_desejado": "sem_prazo", "geral.processos_automatizar": "Baixa de estoque.",
      "geral.qtd_usuarios": 2, "geral.perfis_usuarios": ["dono", "atendimento"], "geral.dispositivos": ["computador"], "geral.precisa_integracoes": false,
      "comercio.qtd_produtos": "ate_100", "comercio.controla_estoque": false, "comercio.canais_venda": ["loja_fisica"], "comercio.formas_pagamento": ["pix"],
      "comercio.cadastra_clientes": false, "comercio.emite_documentos_fiscais": "nao",
    } });
    expect(envio.status).toBe(200);
    const respostasEnviadas = (await prisma.briefing.findUniqueOrThrow({ where: { id: linha.id } })).answers;
    expect((await admin.post(`/api/briefings/${linha.id}/corrections`).send({ questionKey: "geral.qtd_usuarios", text: "Serão 4 usuários." })).status).toBe(201);
    const v1 = await admin.post(`/api/briefings/${linha.id}/analyses`).send({});
    await esperarAnalises();
    const v2 = await admin.post(`/api/briefings/${linha.id}/analyses`).send({});
    await esperarAnalises();
    expect([v1.body.version, v2.body.version]).toEqual([1, 2]);
    const linhas = await prisma.briefingAnalysis.findMany({ where: { briefingId: linha.id }, orderBy: { version: "asc" } });
    expect(linhas.map((l) => [l.version, l.status])).toEqual([[1, "COMPLETED"], [2, "COMPLETED"]]);
    expect((linhas[0]!.result as { functionalRequirements: unknown[] }).functionalRequirements).toHaveLength(2);
    expect((await admin.patch(`/api/briefings/${linha.id}/analyses/${v2.body.id}/items/RF-001`).send({ decision: "APPROVED", edits: { name: "Estoque" } })).status).toBe(200);
    expect((await admin.put(`/api/briefings/${linha.id}/analyses/${v2.body.id}/review`).send({ reviewed: true })).status).toBe(200);
    const revisada = await prisma.briefingAnalysis.findUniqueOrThrow({ where: { id: v2.body.id } });
    expect((revisada.review as { items: Record<string, { decision: string }> }).items["RF-001"]!.decision).toBe("APPROVED");
    expect((revisada.result as { functionalRequirements: { name: string }[] }).functionalRequirements[0]!.name).toBe("Controle de estoque"); // original intacto
    expect(revisada.reviewedAt).not.toBeNull();
    expect((await admin.get("/api/briefings")).body.find((b: { id: string }) => b.id === linha.id).analysisState).toBe("REVIEWED");
    expect((await prisma.briefing.findUniqueOrThrow({ where: { id: linha.id } })).answers).toEqual(respostasEnviadas);
    expect(await prisma.briefingCorrection.count({ where: { briefingId: linha.id } })).toBe(1);

    expect((await admin.post("/api/auth/logout")).status).toBe(204);
    expect(await prisma.adminSession.count({ where: { adminUser: { email } } })).toBe(0);
    expect((await admin.get("/api/briefings")).status).toBe(401);
  }, 120_000); // banco real na nuvem: várias idas e voltas
});
