// Parte A — perguntas universais, aplicadas a todos os clientes.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim } from "./helpers.js";

export const universal: QuestionnaireDefinitionInput = {
  slug: "universal",
  title: "Questionário universal",
  description: "Perguntas comuns a qualquer negócio. Vêm antes das perguntas do segmento.",
  kind: "UNIVERSAL",
  version: 1,
  sections: [
    {
      key: "identificacao",
      title: "Identificação do negócio",
      questions: [
        { key: "geral.nome_negocio", title: "Qual é o nome do seu negócio?", type: "SHORT_TEXT", required: true },
        {
          key: "geral.descricao_negocio",
          title: "O que a sua empresa faz?",
          description: "Conte em poucas palavras o que vende ou que serviço presta e para quem.",
          type: "LONG_TEXT",
          required: true,
        },
        {
          key: "geral.tempo_atuacao",
          title: "Há quanto tempo a empresa existe?",
          type: "SINGLE_CHOICE",
          options: opcoes(["menos_1_ano", "Menos de 1 ano"], ["1_a_3_anos", "De 1 a 3 anos"], ["3_a_10_anos", "De 3 a 10 anos"], ["mais_10_anos", "Mais de 10 anos"]),
        },
        { key: "geral.regiao_atuacao", title: "Em quais cidades ou regiões a empresa atua?", type: "SHORT_TEXT" },
        { key: "geral.site_redes", title: "Site ou redes sociais da empresa", description: "Se houver.", type: "SHORT_TEXT" },
        { key: "geral.contato_email", title: "E-mail para falarmos sobre o projeto", type: "EMAIL", required: true },
        { key: "geral.contato_telefone", title: "Telefone ou WhatsApp para contato", description: "Com DDD.", type: "PHONE" },
      ],
    },
    {
      key: "funcionamento",
      title: "Funcionamento da empresa",
      questions: [
        {
          key: "geral.qtd_pessoas_empresa",
          title: "Quantas pessoas trabalham na empresa?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["so_eu", "Só eu"], ["2_a_5", "De 2 a 5"], ["6_a_20", "De 6 a 20"], ["21_a_50", "De 21 a 50"], ["mais_50", "Mais de 50"]),
        },
        { key: "geral.qtd_unidades", title: "Quantas unidades (lojas, filiais, salas) a empresa tem?", type: "NUMBER" },
        {
          key: "geral.canais_atendimento",
          title: "Como os clientes chegam até vocês?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["presencial", "Presencialmente"], ["telefone", "Telefone"], ["whatsapp", "WhatsApp"], ["site", "Site"], ["redes_sociais", "Redes sociais"], ["marketplace", "Marketplaces"], ["outro", "Outro"]),
        },
        { key: "geral.horario_funcionamento", title: "Qual é o horário de funcionamento?", type: "SHORT_TEXT" },
        {
          key: "geral.ferramentas_atuais",
          title: "O que a empresa usa hoje para se organizar?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["papel", "Papel e caderno"], ["planilhas", "Planilhas"], ["whatsapp", "WhatsApp"], ["sistema", "Um sistema contratado"], ["nada", "Nada específico"]),
        },
        {
          key: "geral.sistema_atual_nome",
          title: "Qual sistema vocês usam hoje?",
          type: "SHORT_TEXT",
          showIf: { question: "geral.ferramentas_atuais", operator: "includes", value: "sistema" },
        },
        {
          key: "geral.sistema_atual_problemas",
          title: "O que não funciona bem nesse sistema?",
          type: "LONG_TEXT",
          showIf: { question: "geral.ferramentas_atuais", operator: "includes", value: "sistema" },
        },
      ],
    },
    {
      key: "problemas",
      title: "Problemas e dificuldades atuais",
      questions: [
        { key: "geral.principais_dificuldades", title: "Quais são as maiores dificuldades do dia a dia hoje?", type: "LONG_TEXT", required: true },
        {
          key: "geral.areas_com_dificuldade",
          title: "Em quais áreas essas dificuldades aparecem mais?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["vendas", "Vendas"], ["atendimento", "Atendimento"], ["financeiro", "Financeiro"], ["estoque", "Estoque"], ["agenda", "Agenda"], ["equipe", "Gestão da equipe"], ["comunicacao", "Comunicação com clientes"], ["outra", "Outra"]),
        },
        { key: "geral.tempo_tarefas_repetitivas", title: "Quanto tempo por semana a equipe gasta com tarefas repetitivas?", description: "Uma estimativa já ajuda (ex.: 10 horas).", type: "SHORT_TEXT" },
        { key: "geral.exemplo_perda", title: "Já houve perda de dinheiro, clientes ou informações por falta de controle?", description: "Se sim, conte um exemplo.", type: "LONG_TEXT" },
      ],
    },
    {
      key: "objetivos",
      title: "Objetivos que deseja alcançar",
      questions: [
        { key: "geral.objetivo_principal", title: "O que você espera que o sistema resolva?", type: "LONG_TEXT", required: true },
        {
          key: "geral.resultados_esperados",
          title: "Quais resultados são mais importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["reduzir_tempo", "Economizar tempo"], ["reduzir_erros", "Reduzir erros"], ["aumentar_vendas", "Vender mais"], ["melhorar_atendimento", "Melhorar o atendimento"], ["controle_financeiro", "Controlar melhor o dinheiro"], ["informacoes_para_decidir", "Ter informações para decidir"], ["crescer", "Preparar a empresa para crescer"]),
        },
        {
          key: "geral.prazo_desejado",
          title: "Para quando você precisa do sistema?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["ate_1_mes", "Em até 1 mês"], ["1_a_3_meses", "De 1 a 3 meses"], ["3_a_6_meses", "De 3 a 6 meses"], ["sem_prazo", "Não tenho prazo definido"]),
        },
        {
          key: "geral.data_limite",
          title: "Existe uma data limite?",
          description: "Por exemplo, uma inauguração ou o início de uma temporada.",
          type: "DATE",
          showIf: { question: "geral.prazo_desejado", operator: "notEquals", value: "sem_prazo" },
        },
      ],
    },
    {
      key: "automacao",
      title: "Processos que gostaria de automatizar",
      questions: [
        { key: "geral.processos_automatizar", title: "Quais tarefas você gostaria que o sistema fizesse automaticamente?", type: "LONG_TEXT", required: true },
        { key: "geral.processo_mais_importante", title: "Se o sistema fizesse só uma coisa muito bem, qual deveria ser?", type: "SHORT_TEXT" },
        { key: "geral.avisos_automaticos", title: "Gostaria de enviar avisos automáticos aos clientes (lembretes, confirmações)?", type: "BOOLEAN" },
        {
          key: "geral.canais_avisos",
          title: "Por quais canais esses avisos devem ser enviados?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["whatsapp", "WhatsApp"], ["email", "E-mail"], ["sms", "SMS"]),
          showIf: seSim("geral.avisos_automaticos"),
        },
      ],
    },
    {
      key: "usuarios",
      title: "Pessoas que utilizarão o sistema",
      questions: [
        { key: "geral.qtd_usuarios", title: "Quantas pessoas vão usar o sistema?", type: "NUMBER", required: true },
        {
          key: "geral.perfis_usuarios",
          title: "Quem vai usar o sistema?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["dono", "Dono ou sócios"], ["gerencia", "Gerentes"], ["atendimento", "Atendimento ou recepção"], ["financeiro", "Financeiro"], ["operacional", "Equipe operacional"], ["clientes", "Clientes da empresa"]),
        },
        { key: "geral.niveis_acesso", title: "Pessoas diferentes devem ver informações diferentes (níveis de acesso)?", type: "BOOLEAN" },
        {
          key: "geral.dispositivos",
          title: "Em quais aparelhos o sistema será usado?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["computador", "Computador"], ["celular", "Celular"], ["tablet", "Tablet"]),
        },
        { key: "geral.uso_sem_internet", title: "Há momentos em que o sistema precisa funcionar sem internet?", type: "BOOLEAN" },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios e informações necessárias",
      questions: [
        {
          key: "geral.relatorios_desejados",
          title: "Quais relatórios seriam úteis?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["vendas", "Vendas"], ["financeiro", "Financeiro"], ["clientes", "Clientes"], ["estoque", "Estoque"], ["produtividade", "Produtividade da equipe"], ["agenda", "Agenda e atendimentos"]),
        },
        { key: "geral.informacoes_rapidas", title: "Que informações você gostaria de ver com facilidade, todos os dias?", type: "LONG_TEXT" },
        {
          key: "geral.frequencia_relatorios",
          title: "Com que frequência você consulta essas informações?",
          type: "SINGLE_CHOICE",
          options: opcoes(["diaria", "Todos os dias"], ["semanal", "Toda semana"], ["mensal", "Todo mês"]),
        },
        { key: "geral.exportar_planilha", title: "Precisa exportar dados para planilhas?", type: "BOOLEAN" },
      ],
    },
    {
      key: "integracoes",
      title: "Integrações com ferramentas existentes",
      questions: [
        { key: "geral.precisa_integracoes", title: "O sistema precisa se conectar com outras ferramentas que vocês já usam?", type: "BOOLEAN", required: true },
        {
          key: "geral.integracoes",
          title: "Quais ferramentas?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["whatsapp", "WhatsApp"], ["pagamentos", "Meios de pagamento"], ["contabilidade", "Sistema do contador"], ["emissor_fiscal", "Emissor de notas fiscais"], ["marketplace", "Marketplaces"], ["agenda_google", "Google Agenda"], ["planilhas", "Planilhas"], ["outra", "Outra"]),
          showIf: seSim("geral.precisa_integracoes"),
        },
        {
          key: "geral.integracoes_detalhes",
          title: "Conte mais sobre essas integrações",
          description: "Nome das ferramentas e que informações precisam passar de um lado para o outro.",
          type: "LONG_TEXT",
          showIf: seSim("geral.precisa_integracoes"),
        },
      ],
    },
    {
      key: "expectativas",
      title: "Expectativas e observações adicionais",
      questions: [
        { key: "geral.investimento_previsto", title: "Existe um valor previsto para investir no sistema?", description: "Em reais. Opcional.", type: "CURRENCY" },
        { key: "geral.referencias", title: "Conhece algum sistema ou aplicativo que gostaria de usar como referência?", type: "LONG_TEXT" },
        { key: "geral.observacoes", title: "Há algo mais que devemos saber?", type: "LONG_TEXT" },
      ],
    },
  ],
};
