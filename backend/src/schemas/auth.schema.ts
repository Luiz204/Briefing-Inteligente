import { z } from "zod";

export const loginBodySchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("e-mail inválido")),
  password: z.string().min(1, "informe a senha").max(200),
});
export type LoginBody = z.infer<typeof loginBodySchema>;
