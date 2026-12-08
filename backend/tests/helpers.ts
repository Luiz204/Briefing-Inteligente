// Utilitários dos testes: app completo em memória (questionários reais, administradores, sessões e briefings).
import request from "supertest";
import { createApp } from "../src/app.js";
import { QUESTIONNAIRES } from "../src/data/questionnaires/index.js";
import { SEGMENTS } from "../src/data/segments.js";
import type { RouteDeps } from "../src/routes/index.js";
import { InMemoryAnalysisRepository } from "../src/services/analysis/analysis.repository.js";
import type { AnalysisService } from "../src/services/analysis/analysis.service.js";
import { InMemoryAuthRepository } from "../src/services/auth.repository.js";
import { FakeAiProvider } from "./fake-ai.js";
import { InMemoryBriefingRepository } from "../src/services/briefing.repository.js";
import type { DatabasePing } from "../src/services/health.service.js";
import { validateDefinitions } from "../src/services/questionnaire-engine.js";
import { InMemoryQuestionnaireRepository } from "../src/services/questionnaire.repository.js";
import { hashPassword } from "../src/utils/password.js";

export const definicoes = validateDefinitions([...QUESTIONNAIRES], SEGMENTS.map((s) => s.slug));

export function repositorioEmMemoria() {
  return new InMemoryQuestionnaireRepository(definicoes, SEGMENTS);
}

export const UM_ANO_MS = 365 * 86_400_000;

export const ADMIN = { name: "Admin Teste", email: "admin@feitoemcodigo.com.br", password: "senha-forte-de-teste-123" };
const hashAdmin = hashPassword(ADMIN.password); // calculado uma vez (Argon2id é lento de propósito)

/**
 * Relógio controlável nos testes de expiração. Começa no futuro (2030) porque o cookie de sessão usa o relógio do
 * servidor para a data de expiração, e o agente do Supertest descarta cookies vencidos pelo relógio real.
 */
export function relogio(inicio = new Date("2030-01-07T12:00:00Z")) {
  let t = inicio.getTime();
  return { now: () => new Date(t), avancar: (ms: number) => { t += ms; } };
}

export async function montarApp(extra: Partial<RouteDeps> & { databasePing?: DatabasePing } = {}) {
  const auth = new InMemoryAuthRepository();
  auth.addAdmin({ name: ADMIN.name, email: ADMIN.email, passwordHash: await hashAdmin });
  const briefings = new InMemoryBriefingRepository(SEGMENTS);
  const analyses = new InMemoryAnalysisRepository();
  const ai = new FakeAiProvider();
  let servicoAnalise: AnalysisService | null = null;
  const deps: RouteDeps = {
    databasePing: async () => {},
    questionnaireRepository: repositorioEmMemoria(),
    authRepository: auth,
    briefingRepository: briefings,
    analysisRepository: analyses,
    aiProvider: ai,
    aiTimeoutMs: 60_000,
    onAnalysisService: (s) => { servicoAnalise = s; },
    sessionTtlMs: 12 * 3_600_000,
    linkTtlDays: 30,
    publicAppUrl: "http://localhost:5173",
    ...extra,
  };
  const app = createApp(deps);
  /** Espera as análises em segundo plano terminarem. */
  const analisesTerminadas = () => servicoAnalise!.waitForIdle();
  return { app, auth, briefings, analyses, ai, analisesTerminadas };
}

/** App de teste sem login (rotas públicas e health). */
export async function appDeTeste(databasePing: DatabasePing = async () => {}) {
  return (await montarApp({ databasePing })).app;
}

/** Agente do Supertest já autenticado (o cookie de sessão fica guardado nele). */
export async function agenteLogado(app: Awaited<ReturnType<typeof montarApp>>["app"]) {
  const agente = request.agent(app);
  const r = await agente.post("/api/auth/login").send({ email: ADMIN.email, password: ADMIN.password });
  if (r.status !== 200) throw new Error(`login de teste falhou: ${r.status} ${JSON.stringify(r.body)}`);
  return agente;
}

/** Token do link público a partir da URL devolvida na criação do briefing. */
export function tokenDoLink(url: string): string {
  const t = new URL(url).hash.replace(/^#t=/, "");
  if (!t) throw new Error(`link sem token: ${url}`);
  return t;
}
