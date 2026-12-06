// Tratamento centralizado de erros. Formato único de resposta:
// { "error": { "code": "...", "message": "...", "details"?: ... } }
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

function hasStatus(err: unknown): err is { status: number; type?: string } {
  return typeof err === "object" && err !== null && "status" in err && typeof err.status === "number";
}

export function errorHandler(err: unknown, _req: Request, res: Response<ErrorBody>, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, ...(err.details === undefined ? {} : { details: err.details }) },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
    return;
  }

  // Erros do body-parser do Express (JSON malformado, corpo grande demais)
  if (hasStatus(err) && err.status >= 400 && err.status < 500) {
    const message =
      err.type === "entity.parse.failed" ? "JSON inválido no corpo da requisição."
      : err.type === "entity.too.large" ? "Corpo da requisição muito grande."
      : "Requisição inválida.";
    res.status(err.status).json({ error: { code: "BAD_REQUEST", message } });
    return;
  }

  if (env.NODE_ENV !== "test") console.error("[erro não tratado]", err);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Erro interno do servidor.",
      ...(env.NODE_ENV === "development" && err instanceof Error ? { details: err.message } : {}),
    },
  });
}
