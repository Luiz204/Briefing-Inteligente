import express from "express";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { appDeTeste } from "./helpers.js";
import { errorHandler } from "../src/middlewares/error-handler.js";
import { validate } from "../src/middlewares/validate.js";
import { AppError } from "../src/utils/app-error.js";

describe("tratamento centralizado de erros", () => {
  let app: Awaited<ReturnType<typeof appDeTeste>>;
  beforeAll(async () => { app = await appDeTeste(); });

  it("rota inexistente: 404 no formato padrão", async () => {
    const res = await request(app).get("/api/nao-existe");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: "NOT_FOUND", message: "Rota não encontrada: GET /api/nao-existe" } });
  });

  it("JSON malformado: 400", async () => {
    const res = await request(app).post("/api/health").set("Content-Type", "application/json").send("{ruim");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("BAD_REQUEST");
  });

  it("AppError, erro inesperado (sem vazar detalhes em teste) e erro assíncrono", async () => {
    const mini = express();
    mini.get("/app-error", () => { throw new AppError("Briefing não encontrado.", 404, "BRIEFING_NOT_FOUND"); });
    mini.get("/inesperado", () => { throw new Error("segredo interno"); });
    mini.get("/async", async () => { await Promise.resolve(); throw new AppError("falhou", 409, "CONFLICT"); });
    mini.use(errorHandler);
    const a = await request(mini).get("/app-error");
    expect(a.status).toBe(404);
    expect(a.body).toEqual({ error: { code: "BRIEFING_NOT_FOUND", message: "Briefing não encontrado." } });
    const b = await request(mini).get("/inesperado");
    expect(b.status).toBe(500);
    expect(b.body).toEqual({ error: { code: "INTERNAL_ERROR", message: "Erro interno do servidor." } });
    const c = await request(mini).get("/async");
    expect(c.status).toBe(409);
  });
});

describe("validação com Zod (middleware validate)", () => {
  const mini = express();
  mini.use(express.json());
  mini.post(
    "/itens/:id",
    validate({
      params: z.object({ id: z.uuid() }),
      body: z.object({ nome: z.string().trim().min(2), quantidade: z.coerce.number().int().positive() }),
    }),
    (req, res) => { res.json(req.body); },
  );
  mini.use(errorHandler);

  it("aceita dados válidos e devolve os dados já convertidos", async () => {
    const res = await request(mini).post("/itens/3f1c1e9a-6b8e-4a2b-9c0d-1e2f3a4b5c6d").send({ nome: "  Mesa ", quantidade: "2" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ nome: "Mesa", quantidade: 2 });
  });

  it("recusa com 422 e lista cada problema", async () => {
    const res = await request(mini).post("/itens/123").send({ nome: "x" });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    const locais = res.body.error.details.map((d: { location: string; path: string }) => `${d.location}.${d.path}`);
    expect(locais).toEqual(expect.arrayContaining(["params.id", "body.nome", "body.quantidade"]));
  });
});
