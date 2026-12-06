import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/app-error.js";

export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Rota não encontrada: ${req.method} ${req.originalUrl}`, 404, "NOT_FOUND"));
}
