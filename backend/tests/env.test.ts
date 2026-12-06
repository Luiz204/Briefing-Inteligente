import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

describe("variáveis de ambiente", () => {
  it("aplica padrões e separa as origens do CORS", () => {
    const env = loadEnv({ DATABASE_URL: "postgresql://u:s@localhost:5432/db", CORS_ORIGIN: "http://a.com, http://b.com" });
    expect(env.PORT).toBe(3333);
    expect(env.NODE_ENV).toBe("development");
    expect(env.CORS_ORIGIN).toEqual(["http://a.com", "http://b.com"]);
  });

  it("falha com mensagem clara sem DATABASE_URL ou com porta inválida", () => {
    expect(() => loadEnv({})).toThrow(/DATABASE_URL/);
    expect(() => loadEnv({ DATABASE_URL: "mysql://x" })).toThrow(/PostgreSQL/);
    expect(() => loadEnv({ DATABASE_URL: "postgresql://x", PORT: "abc" })).toThrow(/PORT/);
  });
});
