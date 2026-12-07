// Monta a aplicação Express (sem abrir porta), o que permite testar com Supertest.
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { notFound } from "./middlewares/not-found.js";
import { sameOriginOnly } from "./middlewares/same-origin.js";
import { apiRoutes, type RouteDeps } from "./routes/index.js";

export function createApp(deps: RouteDeps): Express {
  const app = express();

  app.disable("x-powered-by");
  // Atrás de proxy, o IP real vem do X-Forwarded-For (usado pelo limite de requisições).
  app.set("trust proxy", env.TRUST_PROXY);
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization"],
    }),
  );
  app.use(sameOriginOnly([...env.CORS_ORIGIN, env.PUBLIC_APP_URL]));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());

  app.use("/api", apiRoutes(deps));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
