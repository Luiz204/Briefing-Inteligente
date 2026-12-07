// Parte B — Salão de beleza e estética.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { secaoAgendamentos } from "./agendamento.js";
import { opcoes, seSim } from "./helpers.js";

export const salao: QuestionnaireDefinitionInput = {
  slug: "salao-de-beleza",
  title: "Salão de beleza e estética",
  description: "Profissionais, serviços, agendamentos, clientes, histórico e financeiro.",
  kind: "SEGMENT",
  segmentSlug: "salao-de-beleza",
  version: 1,
  sections: [
    {
      key: "profissionais",
      title: "Cadastro de profissionais",
      questions: [
        { key: "salao.qtd_profissionais", title: "Quantos profissionais atendem no salão?", type: "NUMBER", required: true },
        { key: "salao.comissao", title: "Os profissionais recebem comissão?", type: "BOOLEAN" },
        {
          key: "salao.regra_comissao",
          title: "Como a comissão é calculada?",
          description: "Ex.: percentual por serviço, valor fixo, diferente por profissional.",
          type: "LONG_TEXT",
          showIf: seSim("salao.comissao"),
        },
      ],
    },
    {
      key: "servicos",
      title: "Cadastro de serviços",
      questions: [
        { key: "salao.servicos_oferecidos", title: "Quais serviços são oferecidos?", type: "LONG_TEXT", required: true },
        { key: "salao.duracao_por_profissional", title: "A duração do serviço muda conforme o profissional?", type: "BOOLEAN" },
        { key: "salao.vende_pacotes", title: "Vocês vendem pacotes de serviços?", type: "BOOLEAN" },
      ],
    },
    secaoAgendamentos("salao"),
    {
      key: "clientes",
      title: "Cadastro de clientes",
      questions: [
        {
          key: "salao.dados_clientes",
          title: "Quais dados dos clientes são necessários?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["nome", "Nome"], ["telefone", "Telefone"], ["email", "E-mail"], ["aniversario", "Data de aniversário"], ["preferencias", "Preferências e observações"]),
        },
      ],
    },
    {
      key: "historico",
      title: "Histórico de atendimentos",
      questions: [
        { key: "salao.historico_atendimentos", title: "Quer guardar o histórico de serviços de cada cliente?", type: "BOOLEAN" },
        {
          key: "salao.historico_fotos",
          title: "O histórico deve incluir fotos de antes e depois?",
          description: "Fotos de clientes só podem ser guardadas com autorização deles.",
          type: "BOOLEAN",
          showIf: seSim("salao.historico_atendimentos"),
        },
      ],
    },
    {
      key: "financeiro",
      title: "Controle financeiro",
      questions: [
        {
          key: "salao.controles_financeiros",
          title: "Quais controles financeiros são necessários?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["caixa_diario", "Caixa do dia"], ["contas_pagar", "Contas a pagar"], ["contas_receber", "Contas a receber"], ["comissoes", "Comissões"], ["despesas", "Despesas"]),
        },
        { key: "salao.vende_produtos", title: "O salão também vende produtos (cosméticos, acessórios)?", type: "BOOLEAN" },
        { key: "salao.estoque_produtos", title: "Precisa controlar o estoque desses produtos?", type: "BOOLEAN", showIf: seSim("salao.vende_produtos") },
      ],
    },
  ],
};
