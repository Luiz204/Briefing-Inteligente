// Parte B — E-commerce.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim } from "./helpers.js";

export const ecommerce: QuestionnaireDefinitionInput = {
  slug: "e-commerce",
  title: "E-commerce",
  description: "Catálogo, checkout, pagamentos, frete, pedidos, marketplaces e estoque.",
  kind: "SEGMENT",
  segmentSlug: "e-commerce",
  version: 1,
  sections: [
    {
      key: "situacao_atual",
      title: "Situação atual",
      questions: [
        {
          key: "ecommerce.vende_online",
          title: "Vocês já vendem pela internet?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["ainda_nao", "Ainda não"], ["loja_propria", "Sim, em loja virtual própria"], ["so_marketplaces", "Sim, só em marketplaces"], ["ambos", "Sim, em loja própria e marketplaces"]),
        },
        {
          key: "ecommerce.plataforma_atual",
          title: "Qual plataforma usam hoje?",
          type: "SHORT_TEXT",
          showIf: { question: "ecommerce.vende_online", operator: "notEquals", value: "ainda_nao" },
        },
      ],
    },
    {
      key: "catalogo",
      title: "Catálogo de produtos",
      questions: [
        {
          key: "ecommerce.qtd_produtos",
          title: "Quantos produtos estarão à venda?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["ate_100", "Até 100"], ["100_a_1000", "De 100 a 1.000"], ["mais_1000", "Mais de 1.000"]),
        },
        { key: "ecommerce.produtos_com_variacoes", title: "Os produtos têm variações (tamanho, cor, modelo)?", type: "BOOLEAN" },
        { key: "ecommerce.responsavel_cadastro", title: "Quem vai cadastrar fotos e descrições dos produtos?", type: "SHORT_TEXT" },
      ],
    },
    {
      key: "checkout",
      title: "Carrinho e checkout",
      questions: [
        { key: "ecommerce.compra_sem_cadastro", title: "O cliente pode comprar sem criar uma conta?", type: "BOOLEAN" },
        { key: "ecommerce.cupons_desconto", title: "Precisa de cupons de desconto?", type: "BOOLEAN" },
        { key: "ecommerce.carrinho_abandonado", title: "Quer lembrar o cliente que deixou produtos no carrinho?", type: "BOOLEAN" },
      ],
    },
    {
      key: "pagamentos",
      title: "Pagamentos",
      questions: [
        {
          key: "ecommerce.formas_pagamento",
          title: "Quais formas de pagamento a loja deve aceitar?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["pix", "Pix"], ["cartao_credito", "Cartão de crédito"], ["boleto", "Boleto"], ["carteira_digital", "Carteira digital"]),
        },
        { key: "ecommerce.intermediador_pagamento", title: "Já tem conta em algum intermediador de pagamento? Qual?", type: "SHORT_TEXT" },
        {
          key: "ecommerce.parcelamento",
          title: "Vai oferecer parcelamento no cartão?",
          type: "BOOLEAN",
          showIf: { question: "ecommerce.formas_pagamento", operator: "includes", value: "cartao_credito" },
        },
        { key: "ecommerce.max_parcelas", title: "Em até quantas parcelas?", type: "NUMBER", showIf: seSim("ecommerce.parcelamento") },
      ],
    },
    {
      key: "frete",
      title: "Frete e entregas",
      questions: [
        {
          key: "ecommerce.modalidades_entrega",
          title: "Como os pedidos serão entregues?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["correios", "Correios"], ["transportadora", "Transportadora"], ["entrega_propria", "Entrega própria"], ["retirada", "Retirada na loja"]),
        },
        { key: "ecommerce.regioes_entrega", title: "Para quais regiões vocês entregam?", type: "SHORT_TEXT" },
        { key: "ecommerce.frete_gratis", title: "Vai oferecer frete grátis?", type: "BOOLEAN" },
        { key: "ecommerce.frete_gratis_valor_minimo", title: "A partir de qual valor de compra o frete é grátis?", type: "CURRENCY", showIf: seSim("ecommerce.frete_gratis") },
      ],
    },
    {
      key: "pedidos",
      title: "Controle de pedidos",
      questions: [
        { key: "ecommerce.pedidos_por_dia", title: "Quantos pedidos por dia vocês esperam?", type: "NUMBER" },
        { key: "ecommerce.acompanhamento_pedido", title: "O cliente deve acompanhar o andamento do pedido pelo site?", type: "BOOLEAN" },
        { key: "ecommerce.trocas_devolucoes", title: "Precisa controlar trocas e devoluções?", type: "BOOLEAN" },
      ],
    },
    {
      key: "marketplaces",
      title: "Integração com marketplaces",
      questions: [
        { key: "ecommerce.integra_marketplaces", title: "A loja precisa se integrar a marketplaces?", type: "BOOLEAN", required: true },
        {
          key: "ecommerce.marketplaces",
          title: "Quais marketplaces?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["mercado_livre", "Mercado Livre"], ["shopee", "Shopee"], ["amazon", "Amazon"], ["magalu", "Magalu"], ["outro", "Outro"]),
          showIf: seSim("ecommerce.integra_marketplaces"),
        },
      ],
    },
    {
      key: "estoque",
      title: "Estoque",
      questions: [
        { key: "ecommerce.controla_estoque", title: "Sua empresa trabalha com controle de estoque?", type: "BOOLEAN", required: true },
        {
          key: "ecommerce.estoque_loja_fisica",
          title: "O estoque é compartilhado com uma loja física?",
          type: "SINGLE_CHOICE",
          options: opcoes(["sim", "Sim"], ["nao", "Não"], ["sem_loja_fisica", "Não tenho loja física"]),
          showIf: seSim("ecommerce.controla_estoque"),
        },
        {
          key: "ecommerce.estoque_sincronizado",
          title: "O estoque deve ser atualizado automaticamente nos marketplaces?",
          type: "BOOLEAN",
          showIf: { all: [seSim("ecommerce.controla_estoque"), seSim("ecommerce.integra_marketplaces")] },
        },
      ],
    },
  ],
};
