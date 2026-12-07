import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { appDeTeste } from "./helpers.js";

describe("GET /api/health", () => {
  it("responde 200 com o banco disponível", async () => {
    const app = await appDeTeste();
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", database: "up" });
    expect(typeof res.body.uptimeSeconds).toBe("number");
    expect(Number.isNaN(Date.parse(res.body.timestamp))).toBe(false);
  });

  it("responde 503 (degraded) quando o banco está fora", async () => {
    const app = await appDeTeste(async () => { throw new Error("sem conexão"); });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toMatchObject({ status: "degraded", database: "down" });
  });
});

describe("segurança básica", () => {
  let app: Awaited<ReturnType<typeof appDeTeste>>;
  beforeAll(async () => { app = await appDeTeste(); });

  it("envia cabeçalhos do helmet e esconde o X-Powered-By", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("CORS libera só a origem configurada", async () => {
    const ok = await request(app).get("/api/health").set("Origin", "http://localhost:5173");
    expect(ok.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    const outra = await request(app).get("/api/health").set("Origin", "https://site-estranho.com");
    expect(outra.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
