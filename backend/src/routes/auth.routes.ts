import { Router, type RequestHandler } from "express";
import { createAuthController } from "../controllers/auth.controller.js";
import { validate } from "../middlewares/validate.js";
import { loginBodySchema } from "../schemas/auth.schema.js";
import type { AuthService } from "../services/auth.service.js";

export function authRoutes(auth: AuthService, guard: RequestHandler, loginLimiter: RequestHandler): Router {
  const c = createAuthController(auth);
  const router = Router();
  router.post("/login", loginLimiter, validate({ body: loginBodySchema }), c.login);
  router.get("/me", guard, c.me);
  router.post("/logout", c.logout);
  return router;
}
