// Revisão das respostas (área administrativa, somente leitura), interpretadas pelo snapshot do briefing.
import request from "supertest";
import { describe, expect, it } from "vitest";
import { agenteLogado, montarApp, repositorioEmMemoria, tokenDoLink } from "./helpers.js";

const COMPLETAS = {
  "geral.nome_negocio": "Mercadinho da Ana",
  "geral.descricao_negocio": "Mercado de bairro com padaria.",
  "geral.contato_email": "ana@mercadinho.com.br",
  "geral.qtd_pessoas_empresa": "2_a_5",
  "geral.canais_atendimento": ["presencial", "whatsapp", "outro"],
  "geral.ferramentas_atuais": ["planilhas"],
  "geral.principais_dificuldades": "Estoque.", // texto longo com poucas palavras
  "geral.objetivo_principal": "Controlar o estoque e saber o que comprar toda semana.",
  "geral.prazo_desejado": "1_a_3_meses",
  "geral.data_limite": "2027-03-01",
  "geral.processos_automatizar": "Baixa do estoque a cada venda no caixa.",
  "geral.qtd_usuarios": 3,
  "geral.perfis_usuarios": ["dono", "atendimento"],
  "geral.dispositivos": ["computador"],
  "geral.precisa_integracoes": false,
  "geral.investimento_previsto": 8500.5,
  "comercio.qtd_produtos": "100_a_1000",
  "comercio.controla_estoque": false,
  "comercio.canais_venda": ["loja_fisica"],
  "comercio.formas_pagamento": ["pix", "dinheiro"],
  "comercio.cadastra_clientes": false,
  "comercio.emite_documentos_fiscais": "nao_sei",
};

async function enviado(respostas: Record<string, unknown> = COMPLETAS, extra: Parameters<typeof montarApp>[0] = {}) {
  const ctx = await montarApp(extra);
  const admin = await agenteLogado(ctx.app);
  const criado = await admin.post("/api/briefings").send({ clientName: "Ana Souza", companyName: "Mercadinho da Ana", email: "ana@mercadinho.com.br", phone: "(11) 98765-4321", segmentSlug: "comercio" });
  const token = tokenDoLink(criado.body.publicLink.url);
  const envio = await request(ctx.app).post("/api/public/briefing/submit").set("Authorization", `Bearer ${token}`).send({ answers: respostas });
  if (envio.status !== 200) throw new Error(`envio falhou: ${JSON.stringify(envio.body)}`);
  const id: string = criado.body.briefing.id;
  return { ...ctx, admin, id, token, ver: () => admin.get(`/api/briefings/${id}/answers`) };
}
type Item = { key: string; shown: boolean; answer: unknown; flags: string[]; title: string; required: boolean };
type Secao = { id: string; title: string; part: string; shown: boolean; questions: Item[] };
const pergunta = (corpo: { sections: Secao[] }, key: string) => corpo.sections.flatMap((s) => s.questions).find((q) => q.key === key)!;

describe("recuperação das respostas", () => {
  it("devolve dados do cliente, segmento, status, data de envio e as respostas por seção, sem tokens nem hashes", async () => {
    const { ver, briefings, token } = await enviado();
    const r = await ver();
    expect(r.status).toBe(200);
    expect(r.headers["cache-control"]).toBe("no-store");
    expect(r.body.briefing).toMatchObject({
      clientName: "Ana Souza", companyName: "Mercadinho da Ana", email: "ana@mercadinho.com.br", phone: "(11) 98765-4321",
      segment: { slug: "comercio", name: "Comércio" }, status: "SUBMITTED", submittedAt: expect.any(String),
    });
    const corpo = JSON.stringify(r.body);
    expect(corpo).not.toContain(briefings.briefings[0]!.publicTokenHash);
    expect(corpo).not.toContain(token);
    expect(corpo).not.toMatch(/publicTokenHash|tokenHash|passwordHash/);
    expect(r.body.snapshot.questionnaires.map((q: { slug: string }) => q.slug)).toEqual(["universal", "comercio"]);
    expect(r.body.integrity).toEqual({ consistent: true, issues: [] });
  });

  it("associa cada resposta à sua pergunta, na ordem das seções originais", async () => {
    const { ver } = await enviado();
    const r = await ver();
    expect(r.body.sections.slice(0, 2).map((s: Secao) => s.title)).toEqual(["Identificação do negócio", "Funcionamento da empresa"]);
    expect(r.body.sections.at(-1).title).toBe("Relatórios de vendas");
    expect(r.body.sections[0].questions[0]).toMatchObject({ key: "geral.nome_negocio", title: "Qual é o nome do seu negócio?", answer: "Mercadinho da Ana", shown: true });
    expect(pergunta(r.body, "geral.qtd_usuarios").answer).toBe(3);
    expect(pergunta(r.body, "geral.investimento_previsto").answer).toBe(8500.5);
    expect(pergunta(r.body, "geral.data_limite").answer).toBe("2027-03-01");
    expect(pergunta(r.body, "comercio.controla_estoque").answer).toBe(false); // "Não" é resposta, não ausência
  });

  it("seleção múltipla preserva todas as opções marcadas, com as opções da pergunta para exibir os rótulos", async () => {
    const { ver } = await enviado();
    const r = await ver();
    const canais = pergunta(r.body, "geral.canais_atendimento") as Item & { options: { value: string; label: string }[] };
    expect(canais.answer).toEqual(["presencial", "whatsapp", "outro"]);
    expect(canais.options.find((o) => o.value === "whatsapp")?.label).toBe("WhatsApp");
  });
});

describe("perguntas condicionais e sem resposta", () => {
  it("pergunta não exibida aparece como não exibida, nunca como respondida, e não conta no resumo", async () => {
    const { ver } = await enviado();
    const r = await ver();
    for (const k of ["comercio.estoque_movimentacoes", "comercio.estoque_minimo", "comercio.alertas_reposicao", "comercio.tipo_documento_fiscal"]) {
      expect(pergunta(r.body, k)).toMatchObject({ shown: false, answer: null, flags: [] });
    }
    expect(pergunta(r.body, "geral.data_limite").shown).toBe(true); // prazo != sem_prazo
    const estoque = r.body.sections.find((s: Secao) => s.title === "Controle de estoque");
    expect(estoque.shown).toBe(true); // a pergunta "controla estoque?" foi exibida
    expect(r.body.summary.notShown).toBeGreaterThan(0);
    expect(r.body.summary.answered).toBe(Object.keys(COMPLETAS).length);
  });

  it("opcional exibida sem resposta é sinalizada de forma discreta; obrigatória sem resposta (rascunho) também", async () => {
    const ctx = await enviado();
    const r = await ctx.ver();
    expect(pergunta(r.body, "geral.regiao_atuacao")).toMatchObject({ shown: true, answer: null, flags: ["OPTIONAL_UNANSWERED"] });
    expect(r.body.summary.unansweredRequired).toBe(0);

    // rascunho incompleto (cenário em que obrigatórias ainda estão vazias)
    const outro = await ctx.admin.post("/api/briefings").send({ clientName: "Bia", companyName: "Loja da Bia", segmentSlug: "comercio" });
    await request(ctx.app).put("/api/public/briefing/draft").set("Authorization", `Bearer ${tokenDoLink(outro.body.publicLink.url)}`).send({ answers: { "geral.nome_negocio": "Loja da Bia" } });
    const rascunho = await ctx.admin.get(`/api/briefings/${outro.body.briefing.id}/answers`);
    expect(rascunho.body.briefing.status).toBe("IN_PROGRESS");
    expect(pergunta(rascunho.body, "geral.contato_email").flags).toEqual(["REQUIRED_UNANSWERED"]);
    expect(rascunho.body.summary.unansweredRequired).toBeGreaterThan(0);
  });

  it("sinais objetivos: texto longo breve, 'Não sei informar' e 'Outro' — sem julgar a resposta", async () => {
    const { ver } = await enviado();
    const r = await ver();
    expect(pergunta(r.body, "geral.principais_dificuldades").flags).toEqual(["BRIEF_TEXT"]);
    expect(pergunta(r.body, "geral.objetivo_principal").flags).toEqual([]);
    expect(pergunta(r.body, "comercio.emite_documentos_fiscais").flags).toEqual(["UNSURE"]);
    expect(pergunta(r.body, "geral.canais_atendimento").flags).toEqual(["OTHER_SELECTED"]);
    expect(pergunta(r.body, "geral.nome_negocio").flags).toEqual([]); // texto curto (SHORT_TEXT) não é sinalizado
    expect(r.body.summary.attention).toBe(3);
  });
});

describe("snapshot e integridade", () => {
  it("usa o snapshot do briefing, mesmo depois de o questionário mudar no banco", async () => {
    const questionarios = repositorioEmMemoria();
    const { ver } = await enviado(COMPLETAS, { questionnaireRepository: questionarios });
    const u = (await questionarios.findQuestionnaire("universal"))!;
    u.sections[0]!.title = "Seção renomeada depois";
    u.sections[0]!.questions[0]!.title = "Pergunta reescrita depois";
    const r = await ver();
    expect(r.body.sections[0].title).toBe("Identificação do negócio");
    expect(r.body.sections[0].questions[0].title).toBe("Qual é o nome do seu negócio?");
  });

  it("a consulta não altera as respostas originais, e não há rota para alterá-las", async () => {
    const { ver, admin, id, briefings } = await enviado();
    const antes = structuredClone(briefings.briefings[0]!.answers);
    await ver();
    await ver();
    expect(briefings.briefings[0]!.answers).toEqual(antes);
    expect(briefings.briefings[0]!.answers).toEqual(COMPLETAS);
    for (const metodo of ["put", "patch", "post", "delete"] as const) {
      expect((await admin[metodo](`/api/briefings/${id}/answers`).send({ answers: {} })).status, metodo).toBe(404);
    }
  });

  it("acusa inconsistências entre snapshot e respostas guardadas, sem corrigir nem exibir como respondidas", async () => {
    const { ver, briefings } = await enviado();
    // simula um registro antigo ou alterado fora do sistema
    const registro = briefings.briefings[0]!;
    registro.answers = { ...(registro.answers as object), "comercio.estoque_minimo": true, "campo.removido": "x", "geral.qtd_usuarios": "três" };
    const copia = structuredClone(registro.answers);
    const r = await ver();
    expect(r.body.integrity.consistent).toBe(false);
    expect(r.body.integrity.issues.map((i: { question: string; code: string }) => `${i.question}:${i.code}`).sort()).toEqual([
      "campo.removido:UNKNOWN_QUESTION",
      "comercio.estoque_minimo:ANSWER_TO_HIDDEN_QUESTION",
      "geral.qtd_usuarios:INVALID_VALUE",
    ]);
    expect(pergunta(r.body, "comercio.estoque_minimo")).toMatchObject({ shown: false, answer: null });
    expect(pergunta(r.body, "geral.qtd_usuarios")).toMatchObject({ answer: "três", flags: ["INVALID_VALUE"] });
    expect(registro.answers).toEqual(copia); // nada foi corrigido no registro
  });
});

describe("acesso", () => {
  it("briefing inexistente: 404; identificador inválido: 422", async () => {
    const { admin } = await enviado();
    expect((await admin.get("/api/briefings/3f1c1e9a-6b8e-4a2b-9c0d-1e2f3a4b5c6d/answers")).status).toBe(404);
    expect((await admin.get("/api/briefings/abc/answers")).status).toBe(422);
  });

  it("sem autenticação: 401", async () => {
    const { app, id } = await enviado();
    const r = await request(app).get(`/api/briefings/${id}/answers`);
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe("UNAUTHENTICATED");
  });
});
