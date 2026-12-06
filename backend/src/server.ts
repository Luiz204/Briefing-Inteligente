// Ponto de entrada: abre a porta e encerra a conexão com o banco ao parar.
import { createApp } from "./app.js";
import { prisma } from "./config/database.js";
import { env } from "./config/env.js";

const app = createApp();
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
