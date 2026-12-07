// Validação dos dados do comando que cadastra administradores (sem senha padrão: tudo vem do ambiente).
import { z } from "zod";
import { MIN_PASSWORD_LENGTH } from "../utils/password.js";

export const adminInputSchema = z.object({
  ADMIN_NAME: z.string({ error: "defina ADMIN_NAME" }).trim().min(2, "ADMIN_NAME muito curto"),
  ADMIN_EMAIL: z.string({ error: "defina ADMIN_EMAIL" }).trim().toLowerCase().pipe(z.email("ADMIN_EMAIL inválido")),
  ADMIN_PASSWORD: z
    .string({ error: "defina ADMIN_PASSWORD" })
    .min(MIN_PASSWORD_LENGTH, `ADMIN_PASSWORD precisa ter ao menos ${MIN_PASSWORD_LENGTH} caracteres`)
    .max(200)
    .refine((s) => new Set(s).size >= 6, "ADMIN_PASSWORD muito repetitiva"),
});

export interface AdminInput {
  name: string;
  email: string;
  password: string;
}

export function parseAdminInput(source: Record<string, string | undefined>): AdminInput {
  const r = adminInputSchema.safeParse(source);
  if (!r.success) throw new Error(r.error.issues.map((i) => `- ${i.message}`).join("\n"));
  return { name: r.data.ADMIN_NAME, email: r.data.ADMIN_EMAIL, password: r.data.ADMIN_PASSWORD };
}
