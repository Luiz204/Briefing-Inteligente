// Briefings (área administrativa): criação, validação, associação dos questionários, snapshot e novo link.
import { describe, expect, it } from "vitest";
import { agenteLogado, montarApp, relogio, tokenDoLink } from "./helpers.js";

const NOVO = { clientName: "Ana Souza", companyName: "Mercadinho da Ana", email: "ana@mercadinho.com.br", phone: "(11) 98765-4321", segmentSlug: "comercio" };

async function preparar(extra: Parameters<typeof montarApp>[0] = {}) {
  const ctx = await montarApp(extra);
  return { ...ctx, api: await agenteLogado(ctx.app) };
}

describe("criação de briefing", () => {
  it("cria com status CREATED, link com token no fragmento e validade de 30 dias", async () => {
    const tempo = relogio();
    const { api } = await preparar({ now: tempo.now });
    const r = await api.post("/api/briefings").send(NOVO);
    expect(r.status).toBe(201);
    expect(r.body.briefing).toMatchObject({
      clientName: "Ana Souza",
      companyName: "Mercadinho da Ana",
      email: "ana@mercadinho.com.br",
      phone: "(11) 98765-4321",
      segment: { slug: "comercio", name: "Comércio" },
      status: "CREATED",
      linkState: "valid",
      createdAt: expect.any(String),
      submittedAt: null,
    });
    expect(r.body.publicLink.url).toMatch(/^http:\/\/localhost:5173\/responder#t=[A-Za-z0-9_-]{43}$/);
    expect(r.body.publicLink.expiresAt).toBe("2030-02-06T12:00:00.000Z");
  });

  it("e-mail e telefone são opcionais", async () => {
    const { api } = await preparar();
    const r = await api.post("/api/briefings").send({ clientName: "Bruno", companyName: "Oficina do Bruno", segmentSlug: "prestacao-de-servicos", email: "", phone: "" });
    expect(r.status).toBe(201);
    expect(r.body.briefing).toMatchObject({ email: null, phone: null });
  });

  it("segmento inexistente: 404", async () => {
    const { api } = await preparar();
    const r = await api.post("/api/briefings").send({ ...NOVO, segmentSlug: "padaria" });
    expect(r.status).toBe(404);
    expect(r.body.error.code).toBe("SEGMENT_NOT_FOUND");
  });

  it("dados inválidos: 422 com cada campo", async () => {
    const { api } = await preparar();
    const r = await api.post("/api/briefings").send({ clientName: " ", email: "ana@", phone: "123", segmentSlug: "Comércio!" });
    expect(r.status).toBe(422);
    const campos = r.body.error.details.map((d: { path: string }) => d.path);
    expect(campos).toEqual(expect.arrayContaining(["clientName", "companyName", "email", "phone", "segmentSlug"]));
  });

  it("associa universal + módulo do segmento, na ordem; 'Outros' fica só com o universal", async () => {
    const { api } = await preparar();
    const comercio = await api.post("/api/briefings").send(NOVO);
    expect(comercio.body.briefing.questionnaire.questionnaires.map((q: { slug: string }) => q.slug)).toEqual(["universal", "comercio"]);
    const outros = await api.post("/api/briefings").send({ ...NOVO, segmentSlug: "outros" });
    expect(outros.body.briefing.questionnaire.questionnaires.map((q: { slug: string }) => q.slug)).toEqual(["universal"]);
  });

  it("o snapshot preserva ordem e não repete perguntas", async () => {
    const { api, briefings } = await preparar();
    await api.post("/api/briefings").send({ ...NOVO, segmentSlug: "clinica" });
    const snap = briefings.briefings[0]!.questionnaireSnapshot as { questionnaires: { sections: { order: number; questions: { key: string; order: number }[] }[] }[] };
    const chaves = snap.questionnaires.flatMap((q) => q.sections.flatMap((s) => s.questions.map((p) => p.key)));
    expect(new Set(chaves).size).toBe(chaves.length);
    expect(chaves[0]).toBe("geral.nome_negocio");
    expect(chaves.at(-1)).toBe("clinica.relatorios");
    for (const q of snap.questionnaires) {
      expect(q.sections.map((s) => s.order)).toEqual(q.sections.map((_, i) => i + 1));
      for (const s of q.sections) expect(s.questions.map((p) => p.order)).toEqual(s.questions.map((_, i) => i + 1));
    }
  });
});

describe("consulta e segurança dos dados", () => {
  it("lista e detalhe nunca expõem o hash do token nem o token", async () => {
    const { api, briefings } = await preparar();
    const criado = await api.post("/api/briefings").send(NOVO);
    const token = tokenDoLink(criado.body.publicLink.url);
    const hash = briefings.briefings[0]!.publicTokenHash;
    const lista = await api.get("/api/briefings");
    const detalhe = await api.get(`/api/briefings/${criado.body.briefing.id}`);
    for (const corpo of [JSON.stringify(criado.body.briefing), JSON.stringify(lista.body), JSON.stringify(detalhe.body)]) {
      expect(corpo).not.toContain(hash);
      expect(corpo).not.toContain(token);
      expect(corpo).not.toMatch(/publicTokenHash|tokenHash/);
    }
    expect(lista.body).toHaveLength(1);
    expect(lista.body[0]).toMatchObject({ clientName: "Ana Souza", companyName: "Mercadinho da Ana", segment: { name: "Comércio" }, status: "CREATED" });
    expect(detalhe.body.questionnaire.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("detalhe: 404 para briefing inexistente e 422 para id inválido", async () => {
    const { api } = await preparar();
    expect((await api.get("/api/briefings/3f1c1e9a-6b8e-4a2b-9c0d-1e2f3a4b5c6d")).status).toBe(404);
    expect((await api.get("/api/briefings/123")).status).toBe(422);
  });

  it("link sem prazo quando PUBLIC_LINK_TTL_DAYS = 0", async () => {
    const { api } = await preparar({ linkTtlDays: 0 });
    const r = await api.post("/api/briefings").send(NOVO);
    expect(r.body.publicLink.expiresAt).toBeNull();
    expect(r.body.briefing.linkExpiresAt).toBeNull();
  });
});

describe("novo link", () => {
  it("gera outro token e invalida o anterior", async () => {
    const { app, api } = await preparar();
    const criado = await api.post("/api/briefings").send(NOVO);
    const antigo = tokenDoLink(criado.body.publicLink.url);
    const novo = await api.post(`/api/briefings/${criado.body.briefing.id}/link`).send({});
    expect(novo.status).toBe(200);
    const token = tokenDoLink(novo.body.publicLink.url);
    expect(token).not.toBe(antigo);
    const { default: request } = await import("supertest");
    expect((await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${antigo}`)).status).toBe(404);
    expect((await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${token}`)).status).toBe(200);
  });
});
