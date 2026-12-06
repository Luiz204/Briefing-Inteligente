// Valida body, query e params com Zod antes do controller. Os dados validados substituem os originais
// (body e params) ou ficam em res.locals.query (query é somente leitura no Express 5).
import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { AppError } from "../utils/app-error.js";

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const issues: { location: string; path: string; message: string }[] = [];

    for (const location of ["body", "query", "params"] as const) {
      const schema = schemas[location];
      if (!schema) continue;
      const result = schema.safeParse(req[location]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({ location, path: issue.path.join("."), message: issue.message });
        }
        continue;
      }
      if (location === "query") res.locals.query = result.data;
      else req[location] = result.data;
    }

    if (issues.length > 0) {
      next(new AppError("Dados inválidos.", 422, "VALIDATION_ERROR", issues));
      return;
    }
    next();
  };
}
