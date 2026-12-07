// Parte B — Clínicas.
// Dados de saúde são sensíveis (LGPD, art. 11): o briefing pergunta sobre processos e funcionalidades,
// nunca sobre pacientes reais. As descrições lembram o cliente disso.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { secaoAgendamentos } from "./agendamento.js";
import { opcoes, seSim, SIM_NAO_JA_UTILIZO } from "./helpers.js";

const AVISO = "Descreva só como funciona o processo. Não informe dados de pacientes.";

export const clinica: QuestionnaireDefinitionInput = {
  slug: "clinica",
  title: "Clínica",
  description: "Pacientes, agendamentos, profissionais, prontuário e relatórios administrativos. Sem dados clínicos reais.",
  kind: "SEGMENT",
  segmentSlug: "clinica",
  version: 1,
  sections: [
    {
      key: "pacientes",
      title: "Cadastro de pacientes",
      description: AVISO,
      questions: [
        {
          key: "clinica.campos_cadastro_paciente",
          title: "Que tipos de dados cadastrais o sistema precisará guardar de cada paciente?",
          description: "Marque só os tipos de dados. Não envie dados de pacientes.",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["nome", "Nome"], ["contato", "Telefone e e-mail"], ["data_nascimento", "Data de nascimento"], ["cpf", "CPF"], ["endereco", "Endereço"], ["convenio", "Convênio ou plano de saúde"], ["responsavel", "Responsável (menores de idade)"]),
        },
        { key: "clinica.atende_convenios", title: "A clínica atende por convênio ou plano de saúde?", type: "BOOLEAN" },
        { key: "clinica.faturamento_convenios", title: "Precisa controlar o faturamento dos convênios?", type: "BOOLEAN", showIf: seSim("clinica.atende_convenios") },
      ],
    },
    secaoAgendamentos("clinica"),
    {
      key: "profissionais",
      title: "Profissionais",
      questions: [
        { key: "clinica.qtd_profissionais", title: "Quantos profissionais atendem na clínica?", type: "NUMBER", required: true },
        { key: "clinica.especialidades", title: "Quais especialidades a clínica oferece?", type: "SHORT_TEXT" },
        { key: "clinica.repasse_profissionais", title: "Precisa calcular o repasse ou a comissão dos profissionais?", type: "BOOLEAN" },
      ],
    },
    {
      key: "prontuario",
      title: "Prontuário",
      description: AVISO,
      questions: [
        { key: "clinica.precisa_prontuario", title: "O sistema precisa ter prontuário?", type: "SINGLE_CHOICE", required: true, options: SIM_NAO_JA_UTILIZO },
        {
          key: "clinica.estrutura_prontuario",
          title: "Que partes o prontuário deve ter?",
          description: "Ex.: anamnese, evolução, prescrições, anexos de exames. Descreva só a estrutura, sem dados de pacientes.",
          type: "LONG_TEXT",
          showIf: { question: "clinica.precisa_prontuario", operator: "equals", value: "sim" },
        },
        {
          key: "clinica.acesso_prontuario",
          title: "Quem pode ver o prontuário?",
          type: "MULTIPLE_CHOICE",
          required: true,
          options: opcoes(["profissional_responsavel", "Só o profissional responsável"], ["todos_profissionais", "Todos os profissionais"], ["recepcao_parcial", "Recepção, sem o conteúdo clínico"]),
          showIf: { question: "clinica.precisa_prontuario", operator: "equals", value: "sim" },
        },
        {
          key: "clinica.sistema_prontuario_atual",
          title: "Qual sistema vocês usam hoje para o prontuário?",
          type: "SHORT_TEXT",
          showIf: { question: "clinica.precisa_prontuario", operator: "equals", value: "ja_utilizo" },
        },
      ],
    },
    {
      key: "relatorios",
      title: "Relatórios administrativos",
      questions: [
        {
          key: "clinica.relatorios",
          title: "Quais relatórios administrativos são importantes?",
          type: "MULTIPLE_CHOICE",
          options: opcoes(["atendimentos_periodo", "Atendimentos por período"], ["faltas", "Faltas e cancelamentos"], ["faturamento", "Faturamento"], ["por_profissional", "Por profissional"], ["convenios", "Por convênio"]),
        },
      ],
    },
  ],
};
