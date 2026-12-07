// Integração com PostgreSQL de verdade (repositórios Prisma). Roda só com TEST_DATABASE_URL definida
// (use um banco ou branch de testes do Neon, nunca o de produção). Os dados criados são apagados no fim.
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app.js";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { PrismaAuthRepository } from "../../src/services/auth.repository.js";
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

  beforeAll(async () => {
    await prisma.adminUser.create({ data: { name: "Teste de integração", email, passwordHash: await hashPassword(senha) } });
    app = createApp({
      questionnaireRepository: new PrismaQuestionnaireRepository(prisma),
      authRepository: new PrismaAuthRepository(prisma),
      briefingRepository: new PrismaBriefingRepository(prisma),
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

    expect((await admin.post("/api/auth/logout")).status).toBe(204);
    expect(await prisma.adminSession.count({ where: { adminUser: { email } } })).toBe(0);
    expect((await admin.get("/api/briefings")).status).toBe(401);
  });
});
