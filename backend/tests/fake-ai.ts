// Provedor de IA simulado para os testes (a suíte nunca chama a API real).
import { AiError, type AiProvider, type StructuredRequest, type StructuredResponse } from "../src/services/ai/provider.js";
import type { AnalysisResult } from "../src/schemas/analysis.schema.js";

type Comportamento = (req: StructuredRequest) => Promise<unknown> | unknown;

export class FakeAiProvider implements AiProvider {
  readonly name = "fake";
  readonly model = "modelo-de-teste";
  readonly requests: StructuredRequest[] = [];
  private comportamento: Comportamento = () => structuredClone(ANALISE_VALIDA);

  /** Define o que a "IA" devolve (um objeto) ou faz (lançar AiError, demorar...). */
  responder(fn: Comportamento) {
    this.comportamento = fn;
    return this;
  }

  async generateStructured(req: StructuredRequest): Promise<StructuredResponse> {
    this.requests.push(req);
    const output = await this.comportamento(req);
    return { output, model: this.model, usage: { inputTokens: 1000, outputTokens: 500 }, stopReason: "end_turn", durationMs: 5 };
  }
}

/** Simula o provedor real estourando o tempo limite (respeita o timeout pedido). */
export const demorarAlemDoLimite = (req: StructuredRequest) =>
  new Promise((_, rej) => setTimeout(() => rej(new AiError("TIMEOUT", "teste")), Math.min(req.timeoutMs, 50)));

export const falharConexao = () => {
  throw new AiError("UNAVAILABLE", "ECONNREFUSED");
};

const fonte = (questionKey: string, excerpt: string) => ({ questionKey, excerpt });
const afirmacao = (text: string, classification: "CONFIRMED" | "INFERRED" | "SUGGESTED" | "PENDING", sources = [] as ReturnType<typeof fonte>[]) => ({ text, classification, sources });

/** Análise coerente com as respostas COMPLETAS do comércio usadas nos testes. */
export const ANALISE_VALIDA: AnalysisResult = {
  executiveSummary: {
    companyName: "Mercadinho da Ana",
    segment: "Comércio",
    businessDescription: afirmacao("Mercado de bairro.", "CONFIRMED", [fonte("geral.descricao_negocio", "Mercado de bairro")]),
    mainObjective: afirmacao("Controlar o estoque.", "CONFIRMED", [fonte("geral.objetivo_principal", "Controlar o estoque")]),
    mainProblems: [afirmacao("Controle de estoque feito no caderno.", "CONFIRMED", [fonte("geral.principais_dificuldades", "Estoque no caderno")])],
    expectedOutcome: afirmacao("Reduzir perdas por falta de controle.", "INFERRED", [fonte("geral.objetivo_principal", "Controlar o estoque")]),
  },
  diagnosis: {
    currentOperation: [afirmacao("Atendimento presencial.", "CONFIRMED", [fonte("geral.canais_atendimento", "Presencialmente")])],
    manualProcesses: [afirmacao("Estoque controlado no caderno.", "CONFIRMED", [fonte("geral.principais_dificuldades", "Estoque no caderno")])],
    reportedDifficulties: [],
    automationOpportunities: [afirmacao("Baixa automática de estoque a cada venda.", "CONFIRMED", [fonte("geral.processos_automatizar", "Baixa de estoque")])],
    priorityNeeds: [],
  },
  functionalRequirements: [
    {
      id: "RF-001", name: "Controle de estoque", description: "O sistema deverá registrar entradas e saídas de produtos.",
      rationale: "O cliente relatou controle de estoque no caderno.", classification: "CONFIRMED",
      sources: [fonte("geral.principais_dificuldades", "Estoque no caderno"), fonte("geral.processos_automatizar", "Baixa de estoque")],
      priority: "HIGH", priorityRationale: "É o objetivo principal informado.",
    },
    {
      id: "RF-002", name: "Cadastro de clientes", description: "O sistema poderá cadastrar clientes.",
      rationale: "Pode apoiar vendas futuras.", classification: "SUGGESTED", sources: [], priority: "LOW", priorityRationale: "Não foi pedido.",
    },
  ],
  nonFunctionalRequirements: [
    { id: "RNF-001", category: "USABILITY", name: "Uso no caixa", description: "Telas simples para o caixa.", rationale: "Uso diário por atendentes.", classification: "INFERRED", sources: [fonte("geral.perfis_usuarios", "Atendimento ou recepção")] },
  ],
  businessRules: [
    { id: "RN-001", category: "INVENTORY", description: "Cada venda baixa o estoque do produto vendido.", classification: "CONFIRMED", sources: [fonte("geral.processos_automatizar", "Baixa de estoque")] },
  ],
  integrations: [],
  modules: [
    { id: "MOD-001", name: "Produtos e estoque", objective: "Controlar o estoque.", features: ["Entradas", "Saídas"], relatedRequirements: ["RF-001"], rationale: "Necessidade principal.", priority: "HIGH", priorityRationale: "Objetivo principal.", classification: "CONFIRMED" },
  ],
  risks: [
    { id: "RISCO-001", type: "SCOPE", description: "Volume de produtos pode exigir importação inicial.", impact: "Prazo de implantação.", classification: "INFERRED", sources: [fonte("comercio.qtd_produtos", "Até 100")] },
  ],
  pendingItems: [
    { id: "PEND-001", question: "Como é feita a compra de fornecedores hoje?", reason: "Define o registro de entradas.", dependsOn: ["RF-001"], priority: "MEDIUM" },
  ],
  followUpQuestions: [
    { id: "PERG-001", question: "Vocês precisam de estoque mínimo por produto?", gap: "Não foi informado se há alertas de reposição.", relatedIds: ["RF-001"] },
  ],
};
