import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      // Os testes não abrem conexão: o ping do banco é injetado. Só precisa ser uma URL válida.
      DATABASE_URL: "postgresql://teste:teste@localhost:5432/teste",
      CORS_ORIGIN: "http://localhost:5173",
    },
  },
});
