// Autenticação do administrador: login, sessão por cookie, proteção das rotas, logout, CSRF e limite de tentativas.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { ADMIN, agenteLogado, montarApp, relogio } from "./helpers.js";

const cookieDe = (res: request.Response) => ([] as string[]).concat(res.headers["set-cookie"] ?? []).find((c) => c.startsWith("bi_sessao="));

describe("login", () => {
  it("login válido: devolve o administrador e grava o cookie HttpOnly, SameSite=Strict, só em /api", async () => {
    const { app, auth } = await montarApp();
    const res = await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: ADMIN.password });
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: expect.any(String), name: ADMIN.name, email: ADMIN.email });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|argon2/);
    const cookie = cookieDe(res)!;
    expect(cookie).toMatch(/^bi_sessao=[A-Za-z0-9_-]{43};/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api/);
    expect(cookie).not.toMatch(/Secure/); // só em produção
    // No banco fica o hash do token, não o token.
    const token = cookie.split(";")[0]!.split("=")[1]!;
    expect([...auth.sessions.keys()]).not.toContain(token);
    expect([...auth.sessions.keys()][0]).toMatch(/^[a-f0-9]{64}$/);
  });

  it("e-mail com maiúsculas e espaços é normalizado", async () => {
    const { app } = await montarApp();
    const res = await request(app).post("/api/auth/login").send({ email: `  ${ADMIN.email.toUpperCase()} `, password: ADMIN.password });
    expect(res.status).toBe(200);
  });

  it("senha incorreta e usuário inexistente recebem a mesma resposta, sem cookie", async () => {
    const { app } = await montarApp();
    const errada = await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: "senha-errada-123" });
    const naoExiste = await request(app).post("/api/auth/login").send({ email: "ninguem@exemplo.com", password: ADMIN.password });
    for (const r of [errada, naoExiste]) {
      expect(r.status).toBe(401);
      expect(r.body).toEqual({ error: { code: "INVALID_CREDENTIALS", message: "E-mail ou senha incorretos." } });
      expect(cookieDe(r)).toBeUndefined();
    }
  });

  it("dados de login inválidos: 422", async () => {
    const { app } = await montarApp();
    const r = await request(app).post("/api/auth/login").send({ email: "nao-e-email", password: "" });
    expect(r.status).toBe(422);
  });

  it("limita tentativas de login por IP", async () => {
    const { app } = await montarApp({ rateLimits: { login: { windowMs: 60_000, limit: 3 } } });
    for (let i = 0; i < 3; i++) expect((await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: "errada-123456" })).status).toBe(401);
    const bloqueado = await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: ADMIN.password });
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.error.code).toBe("RATE_LIMITED");
  });
});

describe("sessão e proteção das rotas administrativas", () => {
  it("sem sessão (ou com cookie inválido) todas as rotas administrativas respondem 401", async () => {
    const { app } = await montarApp();
    for (const [metodo, rota] of [["get", "/api/auth/me"], ["get", "/api/briefings"], ["post", "/api/briefings"], ["get", "/api/segments"], ["get", "/api/questionnaires"]] as const) {
      const r = await request(app)[metodo](rota).send({});
      expect(r.status, rota).toBe(401);
      expect(r.body.error.code).toBe("UNAUTHENTICATED");
    }
    const forjado = await request(app).get("/api/auth/me").set("Cookie", `bi_sessao=${"A".repeat(43)}`);
    expect(forjado.status).toBe(401);
  });

  it("GET /api/auth/me devolve o administrador da sessão", async () => {
    const { app } = await montarApp();
    const api = await agenteLogado(app);
    const r = await api.get("/api/auth/me");
    expect(r.status).toBe(200);
    expect(r.body.user.email).toBe(ADMIN.email);
  });

  it("sessão expira depois do prazo", async () => {
    const tempo = relogio();
    const { app } = await montarApp({ now: tempo.now, sessionTtlMs: 60_000 });
    const api = await agenteLogado(app);
    expect((await api.get("/api/auth/me")).status).toBe(200);
    tempo.avancar(61_000);
    expect((await api.get("/api/auth/me")).status).toBe(401);
  });

  it("logout encerra a sessão no servidor: o mesmo cookie deixa de valer", async () => {
    const { app, auth } = await montarApp();
    const login = await request(app).post("/api/auth/login").send({ email: ADMIN.email, password: ADMIN.password });
    const cookie = cookieDe(login)!.split(";")[0]!;
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(200);
    const sair = await request(app).post("/api/auth/logout").set("Cookie", cookie);
    expect(sair.status).toBe(204);
    expect(cookieDe(sair)).toMatch(/^bi_sessao=;/); // apaga o cookie no navegador
    expect(auth.sessions.size).toBe(0);
    expect((await request(app).get("/api/auth/me").set("Cookie", cookie)).status).toBe(401);
  });

  it("CSRF: requisição que altera dados vinda de outro site é recusada, mesmo com sessão", async () => {
    const { app } = await montarApp();
    const api = await agenteLogado(app);
    const corpo = { clientName: "Ana", companyName: "Loja", segmentSlug: "comercio" };
    const ataque = await api.post("/api/briefings").set("Origin", "https://site-malicioso.com").send(corpo);
    expect(ataque.status).toBe(403);
    expect(ataque.body.error.code).toBe("CSRF_REJECTED");
    const crossSite = await api.post("/api/briefings").set("Sec-Fetch-Site", "cross-site").send(corpo);
    expect(crossSite.status).toBe(403);
    const legitimo = await api.post("/api/briefings").set("Origin", "http://localhost:5173").send(corpo);
    expect(legitimo.status).toBe(201);
  });
});
