// Parte B — Restaurantes.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim } from "./helpers.js";

const temSalao = { question: "restaurante.formas_atendimento", operator: "includes", value: "salao" } as const;
const temDelivery = { question: "restaurante.formas_atendimento", operator: "includes", value: "delivery" } as const;

export const restaurante: QuestionnaireDefinitionInput = {
  slug: "restaurante",
  title: "Restaurante",
  description: "Cardápio, pedidos, mesas, entregas, ingredientes e estoque, clientes e relatórios.",
  kind: "SEGMENT",
  segmentSlug: "restaurante",
  version: 1,
  sections: [
    {
      key: "cardapio",
      title: "Cardápio",
      questions: [
        {
          key: "restaurante.formas_atendimento",
          title: "Como vocês atendem?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["salao", "No salão, com mesas"], ["balcao", "No balcão"], ["delivery", "Delivery"], ["retirada", "Retirada no local"]),
        },
        { key: "restaurante.itens_cardapio", title: "Quantos itens tem o cardápio?", type: "NUMBER" },
        { key: "restaurante.itens_com_opcoes", title: "Os itens têm opções ou adicionais (tamanho, ponto da carne, acompanhamentos)?", type: "BOOLEAN" },
        { key: "restaurante.cardapio_digital", title: "Gostaria de ter um cardápio digital (QR Code ou link)?", type: "BOOLEAN" },
      ],
    },
    {
      key: "pedidos",
      title: "Pedidos",
      questions: [
        {
          key: "restaurante.canais_pedido",
          title: "Por onde chegam os pedidos?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["garcom", "Com o garçom"], ["balcao", "No balcão"], ["whatsapp", "WhatsApp"], ["apps_entrega", "Aplicativos de entrega"], ["site", "Site próprio"]),
        },
        { key: "restaurante.pedido_na_cozinha", title: "Os pedidos devem chegar direto na cozinha (tela ou impressora)?", type: "BOOLEAN" },
      ],
    },
    {
      key: "mesas",
      title: "Mesas",
      description: "Aparece para quem atende no salão.",
      questions: [
        { key: "restaurante.qtd_mesas", title: "Quantas mesas o salão tem?", type: "NUMBER", required: true, showIf: temSalao },
        {
          key: "restaurante.controle_comandas",
          title: "Como os pedidos das mesas são controlados hoje?",
          type: "SINGLE_CHOICE",
          options: opcoes(["papel", "Comanda de papel"], ["eletronica", "Comanda eletrônica"], ["por_mesa", "Anotação por mesa"]),
          showIf: temSalao,
        },
        { key: "restaurante.divisao_conta", title: "Precisa dividir a conta entre as pessoas da mesa?", type: "BOOLEAN", showIf: temSalao },
      ],
    },
    {
      key: "entregas",
      title: "Entregas",
      description: "Aparece para quem faz delivery.",
      questions: [
        {
          key: "restaurante.entregadores",
          title: "Quem faz as entregas?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["proprios", "Entregadores próprios"], ["aplicativos", "Entregadores dos aplicativos"], ["ambos", "Os dois"]),
          showIf: temDelivery,
        },
        {
          key: "restaurante.taxa_entrega",
          title: "Como é cobrada a taxa de entrega?",
          type: "SINGLE_CHOICE",
          options: opcoes(["fixa", "Valor fixo"], ["por_bairro", "Por bairro"], ["por_distancia", "Por distância"], ["gratis", "Entrega grátis"]),
          showIf: temDelivery,
        },
        { key: "restaurante.area_entrega", title: "Qual é a área de entrega?", type: "SHORT_TEXT", showIf: temDelivery },
      ],
    },
    {
      key: "estoque",
      title: "Controle de ingredientes e estoque",
      questions: [
        { key: "restaurante.controla_estoque", title: "Sua empresa trabalha com controle de estoque de ingredientes?", type: "BOOLEAN", required: true },
        {
          key: "restaurante.ficha_tecnica",
          title: "Quer que cada prato vendido dê baixa nos ingredientes automaticamente (ficha técnica)?",
          type: "BOOLEAN",
          showIf: seSim("restaurante.controla_estoque"),
        },
        { key: "restaurante.alertas_reposicao", title: "Quer alertas quando um ingrediente estiver acabando?", type: "BOOLEAN", showIf: seSim("restaurante.controla_estoque") },
        { key: "restaurante.controle_validade", title: "Precisa controlar a validade dos ingredientes?", type: "BOOLEAN", showIf: seSim("restaurante.controla_estoque") },
      ],
    },
    {
      key: "clientes",
      title: "Cadastro de clientes",
      questions: [
        { key: "restaurante.cadastra_clientes", title: "Precisa cadastrar os clientes?", type: "BOOLEAN" },
        { key: "restaurante.programa_fidelidade", title: "Gostaria de ter um programa de fidelidade?", type: "BOOLEAN", showIf: seSim("restaurante.cadastra_clientes") },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios",
      questions: [
        {
          key: "restaurante.relatorios",
          title: "Quais relatórios são importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["vendas_periodo", "Vendas por período"], ["mais_vendidos", "Pratos mais vendidos"], ["por_garcom", "Vendas por garçom"], ["custo_pratos", "Custo e margem dos pratos"], ["tempo_preparo", "Tempo de preparo"]),
        },
      ],
    },
  ],
};
