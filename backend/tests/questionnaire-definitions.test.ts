// Carregamento e validação das definições dos questionários (Parte A e Parte B).
import { describe, expect, it } from "vitest";
import { QUESTIONNAIRES } from "../src/data/questionnaires/index.js";
import { SEGMENTS } from "../src/data/segments.js";
import type { QuestionnaireDefinitionInput } from "../src/schemas/questionnaire.schema.js";
import { QuestionnaireDefinitionError, validateDefinitions } from "../src/services/questionnaire-engine.js";
import { definicoes } from "./helpers.js";

const porSlug = (slug: string) => definicoes.find((d) => d.slug === slug)!;

describe("questionário universal (Parte A)", () => {
  it("tem as 9 seções na ordem definida", () => {
    expect(porSlug("universal").sections.map((s) => s.title)).toEqual([
      "Identificação do negócio",
      "Funcionamento da empresa",
      "Problemas e dificuldades atuais",
      "Objetivos que deseja alcançar",
      "Processos que gostaria de automatizar",
      "Pessoas que utilizarão o sistema",
      "Relatórios e informações necessárias",
      "Integrações com ferramentas existentes",
      "Expectativas e observações adicionais",
    ]);
  });

  it("usa os 10 tipos de resposta", () => {
    const tipos = new Set(definicoes.flatMap((d) => d.sections.flatMap((s) => s.questions.map((q) => q.type))));
    expect([...tipos].sort()).toEqual(["BOOLEAN", "CURRENCY", "DATE", "EMAIL", "LONG_TEXT", "MULTIPLE_CHOICE", "NUMBER", "PHONE", "SHORT_TEXT", "SINGLE_CHOICE"]);
  });
});

describe("módulos por segmento (Parte B)", () => {
  it("cada segmento tem seu módulo, menos 'Outros', que usa só o universal", () => {
    const comModulo = definicoes.filter((d) => d.kind === "SEGMENT").map((d) => d.segmentSlug).sort();
    expect(comModulo).toEqual(["clinica", "comercio", "e-commerce", "educacao", "prestacao-de-servicos", "restaurante", "salao-de-beleza"]);
    expect(SEGMENTS.map((s) => s.slug)).toContain("outros");
  });

  it("os módulos cobrem os tópicos pedidos para cada segmento", () => {
    const secoes = (slug: string) => porSlug(slug).sections.map((s) => s.title);
    expect(secoes("comercio")).toEqual(["Cadastro de produtos", "Controle de estoque", "Vendas", "Clientes", "Fornecedores", "Emissão fiscal", "Relatórios de vendas"]);
    expect(secoes("e-commerce")).toEqual(expect.arrayContaining(["Catálogo de produtos", "Carrinho e checkout", "Pagamentos", "Frete e entregas", "Controle de pedidos", "Integração com marketplaces", "Estoque"]));
    expect(secoes("salao-de-beleza")).toEqual(["Cadastro de profissionais", "Cadastro de serviços", "Agendamentos", "Cadastro de clientes", "Histórico de atendimentos", "Controle financeiro"]);
    expect(secoes("restaurante")).toEqual(["Cardápio", "Pedidos", "Mesas", "Entregas", "Controle de ingredientes e estoque", "Cadastro de clientes", "Relatórios"]);
    expect(secoes("prestacao-de-servicos")).toEqual(["Cadastro de clientes", "Cadastro de serviços", "Orçamentos", "Agendamentos", "Acompanhamento de execução", "Histórico de serviços", "Relatórios"]);
    expect(secoes("clinica")).toEqual(["Cadastro de pacientes", "Agendamentos", "Profissionais", "Prontuário", "Relatórios administrativos"]);
    expect(secoes("educacao")).toEqual(["Cadastro de alunos", "Turmas", "Professores", "Matrículas", "Frequência", "Avaliações", "Relatórios"]);
  });

  it("clínica: as seções de pacientes e prontuário avisam para não informar dados de pacientes", () => {
    for (const key of ["pacientes", "prontuario"]) {
      expect(porSlug("clinica").sections.find((s) => s.key === key)?.description).toMatch(/Não informe dados de pacientes/);
    }
  });

  it("obrigatoriedade: o universal tem obrigatórias nas seções essenciais; relatórios e expectativas são opcionais", () => {
    const comObrigatoria = porSlug("universal").sections.filter((s) => s.questions.some((q) => q.required)).map((s) => s.key);
    expect(comObrigatoria).toEqual(["identificacao", "funcionamento", "problemas", "objetivos", "automacao", "usuarios", "integracoes"]);
    const todas = definicoes.flatMap((d) => d.sections.flatMap((s) => s.questions));
    expect(todas.filter((q) => q.required).length).toBeGreaterThan(30);
    expect(todas.filter((q) => !q.required).length).toBeGreaterThan(30);
  });
});

describe("validação das definições", () => {
  const base: QuestionnaireDefinitionInput = {
    slug: "universal",
    title: "Universal",
    kind: "UNIVERSAL",
    version: 1,
    sections: [
      {
        key: "s1",
        title: "Seção 1",
        questions: [
          { key: "geral.tem_estoque", title: "Tem estoque?", type: "BOOLEAN", required: true },
          { key: "geral.canais", title: "Canais", type: "MULTIPLE_CHOICE", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] },
        ],
      },
    ],
  };
  const comPerguntas = (...extras: QuestionnaireDefinitionInput["sections"][number]["questions"]): QuestionnaireDefinitionInput => ({
    ...base,
    sections: [{ ...base.sections[0]!, questions: [...base.sections[0]!.questions, ...extras] }],
  });
  const problemas = (defs: QuestionnaireDefinitionInput[], segs?: string[]) => {
    try {
      validateDefinitions(defs, segs);
      return [];
    } catch (e) {
      expect(e).toBeInstanceOf(QuestionnaireDefinitionError);
      return (e as QuestionnaireDefinitionError).problems;
    }
  };

  it("as definições reais são válidas", () => {
    expect(() => validateDefinitions([...QUESTIONNAIRES], SEGMENTS.map((s) => s.slug))).not.toThrow();
  });

  it("recusa tipo inexistente, seleção sem opções e opções em pergunta de texto", () => {
    expect(problemas([comPerguntas({ key: "geral.x", title: "Xxx", type: "COR" as never })]).join()).toMatch(/type/);
    expect(problemas([comPerguntas({ key: "geral.x", title: "Xxx", type: "SINGLE_CHOICE" })])).toContain("geral.x: seleção precisa de pelo menos 2 opções");
    expect(problemas([comPerguntas({ key: "geral.x", title: "Xxx", type: "SHORT_TEXT", options: [{ value: "a", label: "A" }] })])).toContain("geral.x: o tipo SHORT_TEXT não tem opções");
  });

  it("recusa chave repetida e regra que aponta para pergunta inexistente ou posterior (evita ciclos)", () => {
    expect(problemas([comPerguntas({ key: "geral.tem_estoque", title: "De novo", type: "BOOLEAN" })])).toContain("pergunta repetida: geral.tem_estoque");
    expect(problemas([comPerguntas({ key: "geral.x", title: "Xxx", type: "BOOLEAN", showIf: { question: "geral.nao_existe", operator: "equals", value: true } })])[0]).toMatch(/não existe antes/);
    const adiante = comPerguntas(
      { key: "geral.a", title: "Aaa", type: "BOOLEAN", showIf: { question: "geral.b", operator: "equals", value: true } },
      { key: "geral.b", title: "Bbb", type: "BOOLEAN" },
    );
    expect(problemas([adiante])[0]).toMatch(/geral\.a: a regra usa "geral\.b"/);
  });

  it("recusa regra incompatível com a pergunta usada", () => {
    const p = problemas([
      comPerguntas(
        { key: "geral.r1", title: "Rrr", type: "SHORT_TEXT", showIf: { question: "geral.tem_estoque", operator: "includes", value: "sim" } },
        { key: "geral.r2", title: "Rrr", type: "SHORT_TEXT", showIf: { question: "geral.tem_estoque", operator: "equals", value: "sim" } },
        { key: "geral.r3", title: "Rrr", type: "SHORT_TEXT", showIf: { question: "geral.canais", operator: "equals", value: "a" } },
        { key: "geral.r4", title: "Rrr", type: "SHORT_TEXT", showIf: { question: "geral.canais", operator: "includes", value: "z" } },
      ),
    ]);
    expect(p).toEqual(expect.arrayContaining([
      expect.stringMatching(/geral\.r1: "includes" só vale para seleção múltipla/),
      expect.stringMatching(/geral\.r2: "geral\.tem_estoque" é sim\/não/),
      expect.stringMatching(/geral\.r3: para seleção múltipla .* use "includes"/),
      expect.stringMatching(/geral\.r4: "z" não é opção/),
    ]));
  });

  it("módulo de segmento: exige segmento cadastrado e pode usar perguntas do universal", () => {
    const modulo = (segmentSlug: string): QuestionnaireDefinitionInput => ({
      slug: "mod",
      title: "Módulo",
      kind: "SEGMENT",
      segmentSlug,
      version: 1,
      sections: [{ key: "s", title: "Seção", questions: [{ key: "mod.q", title: "Qqq", type: "BOOLEAN", showIf: { question: "geral.tem_estoque", operator: "equals", value: true } }] }],
    });
    expect(problemas([base, modulo("comercio")], ["comercio"])).toEqual([]);
    expect(problemas([base, modulo("padaria")], ["comercio"])).toContain("mod: segmento padaria não cadastrado");
    expect(problemas([modulo("comercio")], ["comercio"])).toContain("deve haver exatamente 1 questionário universal (há 0)");
  });
});
