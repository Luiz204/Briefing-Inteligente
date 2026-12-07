// Proteção contra CSRF nas requisições que alteram dados.
// A sessão usa cookie SameSite=Strict (o navegador não o envia a partir de outros sites); além disso,
// recusamos POST/PUT/PATCH/DELETE vindos de outra origem (cabeçalhos Origin e Sec-Fetch-Site, que a página não controla).
import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/app-error.js";

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

export function sameOriginOnly(allowedOrigins: readonly string[]) {
  const permitidas = new Set(allowedOrigins.map((o) => new URL(o).origin));
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (METODOS_SEGUROS.has(req.method)) return next();
    const origin = req.get("origin");
    if (origin && !permitidas.has(origin)) return next(new AppError("Origem não autorizada.", 403, "CSRF_REJECTED"));
    if (!origin && req.get("sec-fetch-site") === "cross-site") return next(new AppError("Origem não autorizada.", 403, "CSRF_REJECTED"));
    next();
  };
}
