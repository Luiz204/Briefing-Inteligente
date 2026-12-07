// Todos os questionários (Parte A + módulos da Parte B), na ordem de exibição dos módulos.
import type { QuestionnaireDefinitionInput } from "../../schemas/questionnaire.schema.js";
import { clinica } from "./clinica.js";
import { comercio } from "./comercio.js";
import { ecommerce } from "./ecommerce.js";
import { educacao } from "./educacao.js";
import { restaurante } from "./restaurante.js";
import { salao } from "./salao.js";
import { servicos } from "./servicos.js";
import { universal } from "./universal.js";

export const QUESTIONNAIRES: readonly QuestionnaireDefinitionInput[] = [
  universal,
  comercio,
  ecommerce,
  salao,
  restaurante,
  servicos,
  clinica,
  educacao,
];
