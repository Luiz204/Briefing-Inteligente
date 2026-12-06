// Monta a aplicação Express (sem abrir porta), o que permite testar com Supertest.
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFound } from "./middlewares/not-found.js";
import { apiRoutes, type RouteDeps } from "./routes/index.js";

export function createApp(deps: RouteDeps = {}): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(express.json({ limit: "1mb" }));

  app.use("/api", apiRoutes(deps));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
