// Protege as rotas administrativas: exige um cookie de sessão válido. O administrador fica em res.locals.admin.
import type { NextFunction, Request, Response } from "express";
import type { AdminPublic } from "../services/auth.repository.js";
import type { AuthService } from "../services/auth.service.js";
import { AppError } from "../utils/app-error.js";

export const SESSION_COOKIE = "bi_sessao";

export function requireAdmin(auth: AuthService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const cookies: Record<string, unknown> = req.cookies ?? {};
    const admin = await auth.authenticate(cookies[SESSION_COOKIE]);
    if (!admin) {
      next(new AppError("Faça login para continuar.", 401, "UNAUTHENTICATED"));
      return;
    }
    res.locals.admin = admin;
    next();
  };
}

export function currentAdmin(res: Response): AdminPublic {
  const admin: unknown = res.locals.admin;
  if (!admin) throw new AppError("Faça login para continuar.", 401, "UNAUTHENTICATED");
  return admin as AdminPublic;
}
