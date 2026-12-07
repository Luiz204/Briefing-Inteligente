// Seção de agendamentos (exemplo 3 da especificação), usada pelos segmentos que trabalham com agenda.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { opcoes, seSim } from "./helpers.js";

type Secao = QuestionnaireDefinitionInput["sections"][number];

/** @param prefixo prefixo das chaves do segmento (ex.: "salao") */
export function secaoAgendamentos(prefixo: string, rotuloProfissionais = "profissionais"): Secao {
  const trabalha = `${prefixo}.trabalha_com_agendamento`;
  return {
    key: "agendamentos",
    title: "Agendamentos",
    questions: [
      { key: trabalha, title: "Seu negócio trabalha com agendamentos?", type: "BOOLEAN", required: true },
      {
        key: `${prefixo}.agenda_disponibilidade`,
        title: "Como são definidos os horários disponíveis?",
        description: "Ex.: horário fixo de funcionamento, escala de cada profissional, intervalos entre atendimentos.",
        type: "LONG_TEXT",
        required: true,
        showIf: seSim(trabalha),
      },
      {
        key: `${prefixo}.agenda_por_profissional`,
        title: `Cada um dos ${rotuloProfissionais} tem a própria agenda?`,
        type: "BOOLEAN",
        showIf: seSim(trabalha),
      },
      {
        key: `${prefixo}.agenda_confirmacao`,
        title: "Como os agendamentos devem ser confirmados?",
        type: "MULTIPLE_CHOICE",
        options: opcoes(["mensagem_automatica", "Mensagem automática"], ["ligacao", "Ligação da equipe"], ["sem_confirmacao", "Não é preciso confirmar"]),
        showIf: seSim(trabalha),
      },
      {
        key: `${prefixo}.agenda_cancelamento`,
        title: "Quais são as regras para cancelamentos e remarcações?",
        description: "Ex.: antecedência mínima, cobrança de taxa, limite de remarcações.",
        type: "LONG_TEXT",
        showIf: seSim(trabalha),
      },
      {
        key: `${prefixo}.agendamento_online`,
        title: "O cliente deve poder agendar sozinho, pela internet?",
        type: "BOOLEAN",
        showIf: seSim(trabalha),
      },
    ],
  };
}
