// Parte B — Prestação de serviços.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { secaoAgendamentos } from "./agendamento.js";
import { opcoes, seSim } from "./helpers.js";

export const servicos: QuestionnaireDefinitionInput = {
  slug: "prestacao-de-servicos",
  title: "Prestação de serviços",
  description: "Clientes, serviços, orçamentos, agendamentos, execução, histórico e relatórios.",
  kind: "SEGMENT",
  segmentSlug: "prestacao-de-servicos",
  version: 1,
  sections: [
    {
      key: "clientes",
      title: "Cadastro de clientes",
      questions: [
        {
          key: "servicos.tipo_cliente",
          title: "Vocês atendem pessoas físicas, empresas ou os dois?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["pessoas_fisicas", "Pessoas físicas"], ["empresas", "Empresas"], ["ambos", "Os dois"]),
        },
        {
          key: "servicos.dados_clientes",
          title: "Quais dados dos clientes são necessários?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["nome", "Nome ou razão social"], ["contato", "Telefone e e-mail"], ["cpf_cnpj", "CPF ou CNPJ"], ["endereco", "Endereço"], ["responsavel", "Pessoa responsável (empresas)"]),
        },
      ],
    },
    {
      key: "servicos",
      title: "Cadastro de serviços",
      questions: [
        { key: "servicos.servicos_oferecidos", title: "Quais serviços a empresa presta?", type: "LONG_TEXT", required: true },
        {
          key: "servicos.local_atendimento",
          title: "Onde o serviço é prestado?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["no_cliente", "No local do cliente"], ["na_empresa", "Na empresa"], ["a_distancia", "A distância"], ["varia", "Depende do serviço"]),
        },
      ],
    },
    {
      key: "orcamentos",
      title: "Orçamentos",
      questions: [
        { key: "servicos.faz_orcamentos", title: "Vocês fazem orçamentos antes de prestar o serviço?", type: "BOOLEAN", required: true },
        {
          key: "servicos.envio_orcamento",
          title: "Como o orçamento é enviado ao cliente?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["pdf", "PDF"], ["whatsapp", "WhatsApp"], ["email", "E-mail"], ["impresso", "Impresso"]),
          showIf: seSim("servicos.faz_orcamentos"),
        },
        { key: "servicos.aprovacao_orcamento", title: "O cliente deve aprovar o orçamento pelo sistema?", type: "BOOLEAN", showIf: seSim("servicos.faz_orcamentos") },
        { key: "servicos.validade_orcamento", title: "Por quantos dias o orçamento costuma valer?", type: "NUMBER", showIf: seSim("servicos.faz_orcamentos") },
      ],
    },
    secaoAgendamentos("servicos", "técnicos ou profissionais"),
    {
      key: "execucao",
      title: "Acompanhamento de execução",
      questions: [
        { key: "servicos.acompanha_execucao", title: "Precisa acompanhar o andamento dos serviços (etapas, situação)?", type: "BOOLEAN" },
        { key: "servicos.ordem_servico", title: "Vocês trabalham com ordem de serviço?", type: "BOOLEAN", showIf: seSim("servicos.acompanha_execucao") },
        {
          key: "servicos.registros_execucao",
          title: "O que precisa ser registrado durante o serviço?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["fotos", "Fotos"], ["checklist", "Checklist de tarefas"], ["materiais", "Materiais utilizados"], ["horas", "Horas trabalhadas"], ["confirmacao_cliente", "Confirmação do cliente ao final"]),
          showIf: seSim("servicos.acompanha_execucao"),
        },
      ],
    },
    {
      key: "historico",
      title: "Histórico de serviços",
      questions: [
        { key: "servicos.historico_por_cliente", title: "Quer consultar o histórico de serviços de cada cliente?", type: "BOOLEAN" },
        { key: "servicos.controle_garantia", title: "Precisa controlar a garantia dos serviços prestados?", type: "BOOLEAN" },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios",
      questions: [
        {
          key: "servicos.relatorios",
          title: "Quais relatórios são importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["servicos_periodo", "Serviços por período"], ["faturamento", "Faturamento"], ["por_profissional", "Por técnico ou profissional"], ["orcamentos", "Orçamentos aprovados e recusados"], ["clientes_recorrentes", "Clientes recorrentes"]),
        },
      ],
    },
  ],
};
