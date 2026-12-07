import type { CookieOptions, Request, Response } from "express";
import { env } from "../config/env.js";
import { currentAdmin, SESSION_COOKIE } from "../middlewares/require-admin.js";
import type { LoginBody } from "../schemas/auth.schema.js";
import type { AuthService } from "../services/auth.service.js";

/** HttpOnly (JavaScript não lê), SameSite=Strict (não vai em requisições de outros sites), Secure em produção. */
function opcoesCookie(): CookieOptions {
  return { httpOnly: true, sameSite: "strict", secure: env.NODE_ENV === "production", path: "/api" };
}

export function createAuthController(auth: AuthService) {
  return {
    async login(req: Request<unknown, unknown, LoginBody>, res: Response): Promise<void> {
      const { token, admin, expiresAt } = await auth.login(req.body.email, req.body.password);
      res.cookie(SESSION_COOKIE, token, { ...opcoesCookie(), expires: expiresAt });
      res.json({ user: admin, expiresAt: expiresAt.toISOString() });
    },
    async me(_req: Request, res: Response): Promise<void> {
      res.json({ user: currentAdmin(res) });
    },
    async logout(req: Request, res: Response): Promise<void> {
      const cookies: Record<string, unknown> = req.cookies ?? {};
      await auth.logout(cookies[SESSION_COOKIE]);
      res.clearCookie(SESSION_COOKIE, opcoesCookie());
      res.status(204).end();
    },
  };
}
