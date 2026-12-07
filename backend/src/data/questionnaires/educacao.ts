// Parte B — Educação.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim } from "./helpers.js";

export const educacao: QuestionnaireDefinitionInput = {
  slug: "educacao",
  title: "Educação",
  description: "Alunos, turmas, professores, matrículas, frequência, avaliações e relatórios.",
  kind: "SEGMENT",
  segmentSlug: "educacao",
  version: 1,
  sections: [
    {
      key: "alunos",
      title: "Cadastro de alunos",
      questions: [
        {
          key: "educacao.tipos_ensino",
          title: "Que tipo de ensino a instituição oferece?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["infantil", "Educação infantil"], ["fundamental", "Ensino fundamental"], ["medio", "Ensino médio"], ["tecnico", "Ensino técnico"], ["superior", "Ensino superior"], ["idiomas", "Idiomas"], ["cursos_livres", "Cursos livres"]),
        },
        { key: "educacao.qtd_alunos", title: "Quantos alunos a instituição tem hoje?", type: "NUMBER", required: true },
        { key: "educacao.alunos_menores", title: "Há alunos menores de idade?", type: "BOOLEAN", required: true },
        { key: "educacao.cadastro_responsaveis", title: "Precisa cadastrar os responsáveis pelos alunos?", type: "BOOLEAN", showIf: seSim("educacao.alunos_menores") },
      ],
    },
    {
      key: "turmas",
      title: "Turmas",
      questions: [
        {
          key: "educacao.organizacao_aulas",
          title: "Como as aulas são organizadas?",
          type: "SINGLE_CHOICE",
          required: true,
          options: opcoes(["turmas", "Em turmas"], ["individuais", "Aulas individuais"], ["ambos", "Os dois"]),
        },
        {
          key: "educacao.qtd_turmas",
          title: "Quantas turmas existem hoje?",
          type: "NUMBER",
          showIf: { question: "educacao.organizacao_aulas", operator: "notEquals", value: "individuais" },
        },
      ],
    },
    {
      key: "professores",
      title: "Professores",
      questions: [
        { key: "educacao.qtd_professores", title: "Quantos professores a instituição tem?", type: "NUMBER" },
        { key: "educacao.professores_usam_sistema", title: "Os professores devem usar o sistema (lançar frequência e notas)?", type: "BOOLEAN" },
      ],
    },
    {
      key: "matriculas",
      title: "Matrículas",
      questions: [
        { key: "educacao.matricula_online", title: "A matrícula deve poder ser feita pela internet?", type: "BOOLEAN" },
        { key: "educacao.controla_mensalidades", title: "Precisa controlar mensalidades?", type: "BOOLEAN", required: true },
        { key: "educacao.mensalidade_media", title: "Qual é o valor médio da mensalidade?", type: "CURRENCY", showIf: seSim("educacao.controla_mensalidades") },
        { key: "educacao.inicio_periodo_letivo", title: "Quando começa o próximo período letivo ou turma?", type: "DATE" },
      ],
    },
    {
      key: "frequencia",
      title: "Frequência",
      questions: [
        { key: "educacao.controla_frequencia", title: "Precisa controlar a frequência dos alunos?", type: "BOOLEAN", required: true },
        {
          key: "educacao.aviso_faltas_responsaveis",
          title: "Os responsáveis devem ser avisados das faltas?",
          type: "BOOLEAN",
          showIf: { all: [seSim("educacao.controla_frequencia"), seSim("educacao.alunos_menores")] },
        },
      ],
    },
    {
      key: "avaliacoes",
      title: "Avaliações",
      questions: [
        {
          key: "educacao.tipos_avaliacao",
          title: "Como os alunos são avaliados?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["provas", "Provas"], ["trabalhos", "Trabalhos"], ["conceitos", "Conceitos"], ["sem_avaliacao", "Não há avaliação formal"]),
        },
        { key: "educacao.boletim", title: "O sistema deve gerar boletins?", type: "BOOLEAN" },
        { key: "educacao.certificados", title: "O sistema deve emitir certificados de conclusão?", type: "BOOLEAN" },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios",
      questions: [
        {
          key: "educacao.relatorios",
          title: "Quais relatórios são importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["frequencia", "Frequência"], ["notas", "Notas e desempenho"], ["inadimplencia", "Inadimplência"], ["matriculas", "Matrículas por período"], ["ocupacao_turmas", "Ocupação das turmas"]),
        },
      ],
    },
  ],
};
