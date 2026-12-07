import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/app-error.js";

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  // Só o caminho, sem query string (que poderia carregar algo sensível).
  next(new AppError(`Rota não encontrada: ${req.method} ${req.path}`, 404, "NOT_FOUND"));
}
