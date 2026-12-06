// Configuração do Prisma CLI (migrations, seed). As URLs do banco vêm do .env, nunca do código.
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations usam a conexão direta (DIRECT_URL) quando houver; no Neon, a DATABASE_URL é a do pooler.
    url: process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"],
  },
});
