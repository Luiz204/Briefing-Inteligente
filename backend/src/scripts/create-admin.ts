// Cadastra um administrador (não há cadastro público). Uso, no cmd do Windows, dentro de backend\:
//   set ADMIN_NAME=Seu Nome
//   set ADMIN_EMAIL=voce@feitoemcodigo.com.br
//   set ADMIN_PASSWORD=uma-senha-longa-e-unica
//   npm run admin:create
//   set ADMIN_PASSWORD=
// Se o e-mail já existir, o comando recusa; para trocar a senha, rode com --reset-password.
import "dotenv/config";
import { prisma } from "../config/database.js";
import { hashPassword } from "../utils/password.js";
import { parseAdminInput } from "./admin-input.js";

async function main(): Promise<void> {
  const resetar = process.argv.includes("--reset-password");
  const input = parseAdminInput(process.env);
  const existente = await prisma.adminUser.findUnique({ where: { email: input.email } });

  if (existente && !resetar) {
    throw new Error(`Já existe um administrador com ${input.email}. Para trocar a senha, rode: npm run admin:create -- --reset-password`);
  }
  const passwordHash = await hashPassword(input.password);
  if (existente) {
    await prisma.$transaction([
      prisma.adminUser.update({ where: { id: existente.id }, data: { name: input.name, passwordHash } }),
      prisma.adminSession.deleteMany({ where: { adminUserId: existente.id } }), // encerra as sessões abertas
    ]);
    console.log(`Senha de ${input.email} atualizada. Sessões anteriores encerradas.`);
  } else {
    await prisma.adminUser.create({ data: { name: input.name, email: input.email, passwordHash } });
    console.log(`Administrador ${input.email} criado.`);
  }
}

main()
  .catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
