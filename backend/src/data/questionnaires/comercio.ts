// Parte B — Comércio.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim, SIM_NAO_JA_UTILIZO } from "./helpers.js";

const fiscalSim = { question: "comercio.emite_documentos_fiscais", operator: "equals", value: "sim" } as const;

export const comercio: QuestionnaireDefinitionInput = {
  slug: "comercio",
  title: "Comércio",
  description: "Produtos, estoque, vendas, clientes, fornecedores e emissão fiscal.",
  kind: "SEGMENT",
  segmentSlug: "comercio",
  version: 1,
  sections: [
    {
      key: "produtos",
      title: "Cadastro de produtos",
      questions: [
        {
          key: "comercio.qtd_produtos",
          title: "Quantos produtos diferentes vocês vendem?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["ate_100", "Até 100"], ["100_a_1000", "De 100 a 1.000"], ["mais_1000", "Mais de 1.000"]),
        },
        { key: "comercio.produtos_com_variacoes", title: "Os produtos têm variações (tamanho, cor, sabor)?", type: "BOOLEAN" },
        { key: "comercio.usa_codigo_barras", title: "Vocês usam leitor de código de barras?", type: "BOOLEAN" },
      ],
    },
    {
      key: "estoque",
      title: "Controle de estoque",
      questions: [
        { key: "comercio.controla_estoque", title: "Sua empresa trabalha com controle de estoque?", type: "BOOLEAN", required: true },
        {
          key: "comercio.estoque_dados_produto",
          title: "Que informações de cada produto precisam ser cadastradas?",
          description: "Ex.: nome, código, preço de custo e de venda, unidade, fornecedor.",
          type: "LONG_TEXT",
          showIf: seSim("comercio.controla_estoque"),
        },
        {
          key: "comercio.estoque_movimentacoes",
          title: "Como as mercadorias entram e saem do estoque?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["compra", "Compra de fornecedores"], ["venda", "Venda"], ["devolucao", "Devolução"], ["transferencia", "Transferência entre unidades"], ["perda", "Perda ou avaria"]),
          showIf: seSim("comercio.controla_estoque"),
        },
        { key: "comercio.estoque_minimo", title: "Precisa definir um estoque mínimo por produto?", type: "BOOLEAN", showIf: seSim("comercio.controla_estoque") },
        {
          key: "comercio.alertas_reposicao",
          title: "Quer receber alertas quando um produto chegar ao estoque mínimo?",
          type: "BOOLEAN",
          showIf: { all: [seSim("comercio.controla_estoque"), seSim("comercio.estoque_minimo")] },
        },
      ],
    },
    {
      key: "vendas",
      title: "Vendas",
      questions: [
        {
          key: "comercio.canais_venda",
          title: "Por onde vocês vendem?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["loja_fisica", "Loja física"], ["whatsapp", "WhatsApp"], ["loja_virtual", "Loja virtual"], ["marketplace", "Marketplaces"], ["televendas", "Televendas"]),
        },
        {
          key: "comercio.formas_pagamento",
          title: "Quais formas de pagamento vocês aceitam?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["dinheiro", "Dinheiro"], ["pix", "Pix"], ["cartao_credito", "Cartão de crédito"], ["cartao_debito", "Cartão de débito"], ["boleto", "Boleto"], ["crediario", "Crediário ou fiado"]),
        },
        {
          key: "comercio.controle_crediario",
          title: "Como vocês controlam hoje as vendas no crediário ou fiado?",
          type: "LONG_TEXT",
          showIf: { question: "comercio.formas_pagamento", operator: "includes", value: "crediario" },
        },
        { key: "comercio.vendas_por_dia", title: "Em média, quantas vendas são feitas por dia?", type: "NUMBER" },
        { key: "comercio.ticket_medio", title: "Qual é o valor médio de cada venda?", type: "CURRENCY" },
      ],
    },
    {
      key: "clientes",
      title: "Clientes",
      questions: [
        { key: "comercio.cadastra_clientes", title: "Vocês precisam cadastrar os clientes?", type: "BOOLEAN", required: true },
        {
          key: "comercio.dados_clientes",
          title: "Quais dados dos clientes são necessários?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["nome", "Nome"], ["telefone", "Telefone"], ["email", "E-mail"], ["cpf_cnpj", "CPF ou CNPJ"], ["endereco", "Endereço"], ["aniversario", "Data de aniversário"]),
          showIf: seSim("comercio.cadastra_clientes"),
        },
        { key: "comercio.programa_fidelidade", title: "Gostaria de ter um programa de fidelidade ou pontos?", type: "BOOLEAN", showIf: seSim("comercio.cadastra_clientes") },
      ],
    },
    {
      key: "fornecedores",
      title: "Fornecedores",
      questions: [
        { key: "comercio.cadastra_fornecedores", title: "Precisa cadastrar os fornecedores?", type: "BOOLEAN" },
        { key: "comercio.pedidos_compra", title: "Quer registrar os pedidos de compra feitos aos fornecedores?", type: "BOOLEAN", showIf: seSim("comercio.cadastra_fornecedores") },
      ],
    },
    {
      key: "fiscal",
      title: "Emissão fiscal",
      questions: [
        { key: "comercio.emite_documentos_fiscais", title: "Sua empresa precisa emitir documentos fiscais?", type: "SINGLE_CHOICE", required: true, options: SIM_NAO_JA_UTILIZO },
        {
          key: "comercio.tipo_documento_fiscal",
          title: "Quais documentos fiscais são necessários?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["nfe", "NF-e (nota fiscal eletrônica)"], ["nfce", "NFC-e (nota fiscal de consumidor)"], ["nfse", "NFS-e (nota fiscal de serviço)"], ["nao_sei", "Não sei informar"]),
          showIf: fiscalSim,
        },
        {
          key: "comercio.emissao_atual",
          title: "Como a emissão é feita hoje?",
          type: "SINGLE_CHOICE",
          options: opcoes(["portal", "Manualmente no portal da Sefaz ou da prefeitura"], ["contador", "Pelo contador"], ["outro_sistema", "Em outro sistema"], ["ainda_nao_emite", "Ainda não emitimos"]),
          showIf: fiscalSim,
        },
        { key: "comercio.fornecedor_fiscal", title: "Já possui um sistema ou fornecedor responsável pela emissão? Qual?", type: "SHORT_TEXT", showIf: fiscalSim },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios de vendas",
      questions: [
        {
          key: "comercio.relatorios_vendas",
          title: "Quais relatórios de vendas são importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["por_periodo", "Vendas por período"], ["por_produto", "Por produto"], ["por_vendedor", "Por vendedor"], ["por_pagamento", "Por forma de pagamento"], ["mais_vendidos", "Produtos mais vendidos"], ["margem", "Margem de lucro"]),
        },
      ],
    },
  ],
};
