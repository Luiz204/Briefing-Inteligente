// API de segmentos e questionários (repositório em memória com os questionários reais). Exige login de administrador.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { agenteLogado, montarApp } from "./helpers.js";

const { app } = await montarApp();
const api = await agenteLogado(app);

describe("proteção", () => {
  it("sem login, segmentos e questionários respondem 401", async () => {
    for (const rota of ["/api/segments", "/api/questionnaires", "/api/questionnaires/universal", "/api/segments/comercio/questionnaire"]) {
      const r = await request(app).get(rota);
      expect(r.status, rota).toBe(401);
      expect(r.body.error.code).toBe("UNAUTHENTICATED");
    }
  });
});

describe("GET /api/questionnaires", () => {
  it("lista o universal e os 7 módulos, com contagens", async () => {
    const res = await api.get("/api/questionnaires");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    const u = res.body.find((q: { slug: string }) => q.slug === "universal");
    expect(u).toMatchObject({ kind: "UNIVERSAL", segment: null, stats: { sections: 9 } });
    expect(u.sections).toBeUndefined(); // a lista traz só o resumo
  });

  it("carrega o questionário universal completo", async () => {
    const res = await api.get("/api/questionnaires/universal");
    expect(res.status).toBe(200);
    expect(res.body.sections).toHaveLength(9);
    const primeira = res.body.sections[0].questions[0];
    expect(primeira).toMatchObject({ key: "geral.nome_negocio", type: "SHORT_TEXT", required: true, order: 1, showIf: null, options: null });
    expect(res.body.stats.required).toBeGreaterThan(0);
  });

  it("404 para questionário inexistente e 422 para slug inválido", async () => {
    const nao = await api.get("/api/questionnaires/padaria");
    expect(nao.status).toBe(404);
    expect(nao.body.error.code).toBe("QUESTIONNAIRE_NOT_FOUND");
    const ruim = await api.get("/api/questionnaires/Não%20Vale");
    expect(ruim.status).toBe(422);
  });
});

describe("GET /api/segments", () => {
  it("lista os 8 segmentos; 'Outros' não tem módulo", async () => {
    const res = await api.get("/api/segments");
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    expect(res.body.find((s: { slug: string }) => s.slug === "outros").questionnaire).toBeNull();
    expect(res.body.find((s: { slug: string }) => s.slug === "clinica").questionnaire).toMatchObject({ slug: "clinica", kind: "SEGMENT" });
  });

  it("questionário do segmento = universal + módulo; 'Outros' só o universal", async () => {
    const c = await api.get("/api/segments/comercio/questionnaire");
    expect(c.status).toBe(200);
    expect(c.body.segment).toMatchObject({ slug: "comercio", name: "Comércio" });
    expect(c.body.questionnaires.map((q: { slug: string }) => q.slug)).toEqual(["universal", "comercio"]);
    const o = await api.get("/api/segments/outros/questionnaire");
    expect(o.body.questionnaires.map((q: { slug: string }) => q.slug)).toEqual(["universal"]);
    expect((await api.get("/api/segments/padaria/questionnaire")).status).toBe(404);
  });

  it("POST .../evaluate aplica as regras e valida as respostas", async () => {
    const res = await api.post("/api/segments/comercio/questionnaire/evaluate")
      .send({ answers: { "comercio.emite_documentos_fiscais": "sim", "geral.qtd_usuarios": "três", "nao.existe": 1 } });
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(false);
    expect(res.body.visibleQuestions).toContain("comercio.tipo_documento_fiscal");
    const codigos = res.body.errors.map((e: { question: string; code: string }) => `${e.question}:${e.code}`);
    expect(codigos).toEqual(expect.arrayContaining(["geral.qtd_usuarios:INVALID_VALUE", "nao.existe:UNKNOWN_QUESTION", "comercio.tipo_documento_fiscal:REQUIRED"]));
  });

  it("POST .../evaluate sem 'answers' responde 422", async () => {
    const res = await api.post("/api/segments/comercio/questionnaire/evaluate").send({ respostas: {} });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
