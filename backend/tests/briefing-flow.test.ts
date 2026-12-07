// Integração: administrador cria o briefing -> sistema gera o link -> o link recupera o snapshot certo,
// mesmo depois de o questionário mudar no banco.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { agenteLogado, definicoes, montarApp, repositorioEmMemoria, tokenDoLink } from "./helpers.js";

describe("fluxo completo", () => {
  it("o link devolve exatamente a estrutura da criação, mesmo se o questionário mudar depois", async () => {
    const questionarios = repositorioEmMemoria();
    const { app, briefings } = await montarApp({ questionnaireRepository: questionarios });
    const admin = await agenteLogado(app);

    // 1. o administrador cria o briefing
    const criado = await admin.post("/api/briefings").send({ clientName: "Carla", companyName: "Salão da Carla", segmentSlug: "salao-de-beleza" });
    expect(criado.status).toBe(201);
    const token = tokenDoLink(criado.body.publicLink.url);
    const hashDoConteudo = criado.body.briefing.questionnaire.contentHash;

    // 2. o link abre o universal + salão, com todas as perguntas das definições, na ordem
    const aberto = await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${token}`);
    expect(aberto.status).toBe(200);
    const chaves = (corpo: { questionnaires: { sections: { questions: { key: string }[] }[] }[] }) =>
      corpo.questionnaires.flatMap((q) => q.sections.flatMap((s) => s.questions.map((p) => p.key)));
    const esperadas = ["universal", "salao-de-beleza"].flatMap((slug) => definicoes.find((d) => d.slug === slug)!.sections.flatMap((s) => s.questions.map((p) => p.key)));
    expect(chaves(aberto.body)).toEqual(esperadas);

    // 3. o questionário muda depois (título, versão e uma pergunta removida)
    const universal = (await questionarios.findQuestionnaire("universal"))!;
    universal.version = 2;
    universal.sections[0]!.questions[0]!.title = "Título alterado depois";
    universal.sections[0]!.questions.pop();
    expect((await admin.get("/api/questionnaires/universal")).body.sections[0].questions[0].title).toBe("Título alterado depois");

    // 4. o briefing já criado continua com a estrutura original...
    const depois = await request(app).get("/api/public/briefing").set("Authorization", `Bearer ${token}`);
    expect(depois.body.questionnaires).toEqual(aberto.body.questionnaires);
    expect(depois.body.questionnaires[0].sections[0].questions[0].title).toBe("Qual é o nome do seu negócio?");
    expect((await admin.get(`/api/briefings/${criado.body.briefing.id}`)).body.questionnaire.contentHash).toBe(hashDoConteudo);
    // ...e as respostas são validadas contra o snapshot (a pergunta removida do banco ainda vale neste briefing).
    const removida = esperadas[6]!;
    expect((await request(app).put("/api/public/briefing/draft").set("Authorization", `Bearer ${token}`).send({ answers: { [removida]: "(11) 98765-4321" } })).status).toBe(200);

    // 5. um briefing novo já usa a versão nova
    const novo = await admin.post("/api/briefings").send({ clientName: "Duda", companyName: "Salão da Duda", segmentSlug: "salao-de-beleza" });
    expect(novo.body.briefing.questionnaire.questionnaires[0].version).toBe(2);
    expect(novo.body.briefing.questionnaire.contentHash).not.toBe(hashDoConteudo);
    expect(briefings.briefings).toHaveLength(2);
  });
});
