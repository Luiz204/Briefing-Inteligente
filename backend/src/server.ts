// Ponto de entrada: abre a porta e encerra a conexão com o banco ao parar.
import { createApp } from "./app.js";
import { prisma } from "./config/database.js";
import { env } from "./config/env.js";
import { createAiProvider } from "./services/ai/index.js";
import { PrismaAnalysisRepository } from "./services/analysis/analysis.repository.js";
import { PrismaAuthRepository } from "./services/auth.repository.js";
import { PrismaBriefingRepository } from "./services/briefing.repository.js";
import { PrismaQuestionnaireRepository } from "./services/questionnaire.repository.js";

const app = createApp({
  questionnaireRepository: new PrismaQuestionnaireRepository(prisma),
  authRepository: new PrismaAuthRepository(prisma),
  briefingRepository: new PrismaBriefingRepository(prisma),
  analysisRepository: new PrismaAnalysisRepository(prisma),
  aiProvider: createAiProvider(env),
  aiTimeoutMs: env.AI_TIMEOUT_MS,
  log: (m) => console.info(m),
  sessionTtlMs: env.SESSION_TTL_HOURS * 3_600_000,
  linkTtlDays: env.PUBLIC_LINK_TTL_DAYS,
  publicAppUrl: env.PUBLIC_APP_URL,
});
const server = app.listen(env.PORT, () => {
  console.log(`API do Briefing Inteligente em http://localhost:${env.PORT}/api (${env.NODE_ENV})`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} recebido, encerrando...`);
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
