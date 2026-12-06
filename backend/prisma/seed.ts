// Segmentos de negócio iniciais. Idempotente: pode rodar mais de uma vez.
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";

const SEGMENTOS = ["Comércio", "Restaurante", "Salão de beleza", "Prestação de serviços", "Clínica", "Educação", "Outros"];

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL não definida");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

try {
  for (const name of SEGMENTOS) {
    await prisma.segment.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`Segmentos: ${await prisma.segment.count()}`);
} finally {
  await prisma.$disconnect();
}
