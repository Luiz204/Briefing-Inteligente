// Motor: tipos de resposta, obrigatoriedade, regras condicionais e respostas inexistentes ou inválidas.
import { describe, expect, it } from "vitest";
import { answerSchemaFor, evaluateVisibility, validateAnswers, type EngineQuestion } from "../src/services/questionnaire-engine.js";
import type { QuestionType } from "../src/schemas/questionnaire.schema.js";
import { definicoes } from "./helpers.js";

const perguntasDe = (...slugs: string[]): EngineQuestion[] =>
  slugs.flatMap((slug) => definicoes.find((d) => d.slug === slug)!.sections.flatMap((s) => s.questions));
const comercio = perguntasDe("universal", "comercio");
const salao = perguntasDe("universal", "salao-de-beleza");

const q = (type: QuestionType, extra: Partial<EngineQuestion> = {}): EngineQuestion => ({
  key: "t.q",
  title: "Teste",
  type,
  required: false,
  ...(type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE" ? { options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] } : {}),
  ...extra,
});
const aceita = (type: QuestionType, v: unknown) => answerSchemaFor(q(type)).safeParse(v).success;

describe("tipos de resposta", () => {
  it.each<[QuestionType, unknown[], unknown[]]>([
    ["SHORT_TEXT", ["Loja da Ana"], ["", "   ", 12, "x".repeat(201)]],
    ["LONG_TEXT", ["Texto\ncom linhas"], ["", null, "x".repeat(5001)]],
    ["NUMBER", [0, 12, 3.5], [-1, "12", Number.NaN, Infinity]],
    ["CURRENCY", [0, 19.9, 1500], [-5, 10.123, "R$ 10"]],
    ["BOOLEAN", [true, false], ["sim", 1, "true"]],
    ["SINGLE_CHOICE", ["a"], ["z", ["a"], 1]],
    ["MULTIPLE_CHOICE", [["a"], ["a", "b"]], [[], ["z"], ["a", "a"], "a"]],
    ["DATE", ["2026-12-31", "2028-02-29"], ["31/12/2026", "2026-02-30", "2026-13-01", ""]],
    ["EMAIL", ["ana@loja.com.br"], ["ana@", "loja.com", 5]],
    ["PHONE", ["(11) 98765-4321", "+55 11 3333-4444", "1133334444"], ["123", "abc", "(11) 9876-54"]],
  ])("%s aceita valores válidos e recusa inválidos", (tipo, validos, invalidos) => {
    for (const v of validos) expect(aceita(tipo, v), `${tipo} deveria aceitar ${JSON.stringify(v)}`).toBe(true);
    for (const v of invalidos) expect(aceita(tipo, v), `${tipo} deveria recusar ${JSON.stringify(v)}`).toBe(false);
  });

  it("normaliza texto (remove espaços nas pontas)", () => {
    const r = validateAnswers([q("SHORT_TEXT")], { "t.q": "  Loja  " });
    expect(r.answers["t.q"]).toBe("Loja");
  });
});

describe("perguntas obrigatórias", () => {
  it("lista as obrigatórias visíveis e acusa as que faltam", () => {
    const r = validateAnswers(comercio, {});
    expect(r.valid).toBe(false);
    expect(r.requiredQuestions).toContain("geral.nome_negocio");
    expect(r.requiredQuestions).toContain("comercio.controla_estoque");
    expect(r.errors).toContainEqual({ question: "geral.nome_negocio", code: "REQUIRED", message: "resposta obrigatória" });
    // Obrigatória, mas condicional e escondida: não é cobrada.
    expect(r.requiredQuestions).not.toContain("comercio.estoque_movimentacoes");
  });

  it("texto em branco não conta como resposta", () => {
    const r = validateAnswers([q("SHORT_TEXT", { required: true })], { "t.q": "   " });
    expect(r.errors).toEqual([{ question: "t.q", code: "REQUIRED", message: "resposta obrigatória" }]);
  });
});

describe("regras condicionais", () => {
  const visiveis = (perguntas: EngineQuestion[], respostas: Record<string, unknown>) => evaluateVisibility(perguntas, respostas);

  it("exemplo 1 — emissão fiscal: 'Sim' mostra tipo, emissão atual e fornecedor; outras respostas não", () => {
    const filhas = ["comercio.tipo_documento_fiscal", "comercio.emissao_atual", "comercio.fornecedor_fiscal"];
    const sim = visiveis(comercio, { "comercio.emite_documentos_fiscais": "sim" });
    for (const k of filhas) expect(sim.has(k)).toBe(true);
    for (const resposta of ["nao", "ja_utilizo", "nao_sei"]) {
      const v = visiveis(comercio, { "comercio.emite_documentos_fiscais": resposta });
      for (const k of filhas) expect(v.has(k)).toBe(false);
    }
  });

  it("exemplo 2 — estoque: 'Sim' mostra cadastro, entrada e saída e estoque mínimo; alerta exige os dois 'Sim' (all)", () => {
    const nao = visiveis(comercio, { "comercio.controla_estoque": false });
    expect(nao.has("comercio.estoque_movimentacoes")).toBe(false);
    const sim = visiveis(comercio, { "comercio.controla_estoque": true });
    for (const k of ["comercio.estoque_dados_produto", "comercio.estoque_movimentacoes", "comercio.estoque_minimo"]) expect(sim.has(k)).toBe(true);
    expect(sim.has("comercio.alertas_reposicao")).toBe(false);
    expect(visiveis(comercio, { "comercio.controla_estoque": true, "comercio.estoque_minimo": true }).has("comercio.alertas_reposicao")).toBe(true);
  });

  it("exemplo 3 — agendamento: 'Sim' mostra disponibilidade, profissionais, confirmação e cancelamento", () => {
    const filhas = ["salao.agenda_disponibilidade", "salao.agenda_por_profissional", "salao.agenda_confirmacao", "salao.agenda_cancelamento"];
    const sim = visiveis(salao, { "salao.trabalha_com_agendamento": true });
    for (const k of filhas) expect(sim.has(k)).toBe(true);
    const semResposta = visiveis(salao, {});
    for (const k of filhas) expect(semResposta.has(k)).toBe(false);
  });

  it("diferença (notEquals) e presença de opção (includes)", () => {
    expect(visiveis(comercio, { "geral.prazo_desejado": "1_a_3_meses" }).has("geral.data_limite")).toBe(true);
    expect(visiveis(comercio, { "geral.prazo_desejado": "sem_prazo" }).has("geral.data_limite")).toBe(false);
    expect(visiveis(comercio, {}).has("geral.data_limite")).toBe(false); // sem resposta, a regra não é satisfeita
    expect(visiveis(comercio, { "comercio.formas_pagamento": ["pix", "crediario"] }).has("comercio.controle_crediario")).toBe(true);
    expect(visiveis(comercio, { "comercio.formas_pagamento": ["pix"] }).has("comercio.controle_crediario")).toBe(false);
  });

  it("em cascata: se a pergunta da regra fica escondida, as que dependem dela também", () => {
    const e = perguntasDe("universal", "e-commerce");
    const r = visiveis(e, { "ecommerce.formas_pagamento": ["pix"], "ecommerce.parcelamento": true });
    expect(r.has("ecommerce.parcelamento")).toBe(false);
    expect(r.has("ecommerce.max_parcelas")).toBe(false);
  });

  it("obrigatória condicional passa a ser cobrada quando aparece", () => {
    const r = validateAnswers(comercio, { "comercio.emite_documentos_fiscais": "sim" });
    expect(r.requiredQuestions).toContain("comercio.tipo_documento_fiscal");
    expect(r.errors).toContainEqual(expect.objectContaining({ question: "comercio.tipo_documento_fiscal", code: "REQUIRED" }));
  });
});

describe("respostas inexistentes ou inválidas", () => {
  it("pergunta inexistente gera UNKNOWN_QUESTION", () => {
    const r = validateAnswers(comercio, { "comercio.nao_existe": "x" });
    expect(r.errors).toContainEqual({ question: "comercio.nao_existe", code: "UNKNOWN_QUESTION", message: "pergunta inexistente neste questionário" });
  });

  it("valor inválido gera INVALID_VALUE e não libera perguntas condicionais", () => {
    const r = validateAnswers(comercio, { "comercio.emite_documentos_fiscais": "talvez", "geral.contato_email": "ana@" });
    expect(r.errors).toEqual(expect.arrayContaining([
      { question: "comercio.emite_documentos_fiscais", code: "INVALID_VALUE", message: "opção inexistente nesta pergunta" },
      { question: "geral.contato_email", code: "INVALID_VALUE", message: "e-mail inválido" },
    ]));
    expect(r.visibleQuestions).not.toContain("comercio.tipo_documento_fiscal");
  });

  it("respostas de perguntas escondidas são descartadas (ignored), sem erro", () => {
    const r = validateAnswers(comercio, { "comercio.controla_estoque": false, "comercio.estoque_minimo": true, "comercio.estoque_movimentacoes": ["xyz"] });
    expect(r.ignored).toEqual(expect.arrayContaining(["comercio.estoque_minimo", "comercio.estoque_movimentacoes"]));
    expect(r.answers).not.toHaveProperty("comercio.estoque_minimo");
    expect(r.errors.some((e) => e.question.startsWith("comercio.estoque"))).toBe(false);
  });

  it("um briefing completo e coerente é válido", () => {
    const respostas: Record<string, unknown> = {
      "geral.nome_negocio": "Mercadinho da Ana",
      "geral.descricao_negocio": "Mercado de bairro.",
      "geral.contato_email": "ana@mercadinho.com.br",
      "geral.qtd_pessoas_empresa": "2_a_5",
      "geral.canais_atendimento": ["presencial", "whatsapp"],
      "geral.ferramentas_atuais": ["planilhas"],
      "geral.principais_dificuldades": "Controle de estoque no caderno.",
      "geral.objetivo_principal": "Saber o que comprar e quanto vendi.",
      "geral.prazo_desejado": "sem_prazo",
      "geral.processos_automatizar": "Baixa do estoque na venda.",
      "geral.qtd_usuarios": 3,
      "geral.perfis_usuarios": ["dono", "atendimento"],
      "geral.dispositivos": ["computador"],
      "geral.precisa_integracoes": false,
      "geral.investimento_previsto": 8000,
      "comercio.qtd_produtos": "100_a_1000",
      "comercio.controla_estoque": true,
      "comercio.estoque_movimentacoes": ["compra", "venda"],
      "comercio.canais_venda": ["loja_fisica"],
      "comercio.formas_pagamento": ["pix", "dinheiro"],
      "comercio.cadastra_clientes": false,
      "comercio.emite_documentos_fiscais": "ja_utilizo",
    };
    const r = validateAnswers(comercio, respostas);
    expect(r.errors).toEqual([]);
    expect(r.valid).toBe(true);
    expect(Object.keys(r.answers)).toHaveLength(Object.keys(respostas).length);
  });
});
