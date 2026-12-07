// Utilitários dos testes: app com os questionários reais em memória (sem banco).
import { createApp } from "../src/app.js";
import { QUESTIONNAIRES } from "../src/data/questionnaires/index.js";
import { SEGMENTS } from "../src/data/segments.js";
import { validateDefinitions } from "../src/services/questionnaire-engine.js";
import { InMemoryQuestionnaireRepository } from "../src/services/questionnaire.repository.js";
import type { DatabasePing } from "../src/services/health.service.js";

export const definicoes = validateDefinitions([...QUESTIONNAIRES], SEGMENTS.map((s) => s.slug));

export function repositorioEmMemoria() {
  return new InMemoryQuestionnaireRepository(definicoes, SEGMENTS);
}

export function appDeTeste(databasePing: DatabasePing = async () => {}) {
  return createApp({ databasePing, questionnaireRepository: repositorioEmMemoria() });
}
