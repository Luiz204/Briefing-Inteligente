// Seed: segmentos e questionários (src/data). Idempotente: pode rodar sempre que os arquivos mudarem.
// Valida tudo antes de gravar; depois sincroniza o banco com os arquivos (cria, atualiza e remove o que saiu).
import { PrismaPg } from "@prisma/adapter-pg";
import "dotenv/config";
import { QUESTIONNAIRES } from "../src/data/questionnaires/index.js";
import { SEGMENTS } from "../src/data/segments.js";
import { Prisma, PrismaClient } from "../src/generated/prisma/client.js";
import { validateDefinitions } from "../src/services/questionnaire-engine.js";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL não definida");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const json = (v: unknown) => (v === undefined || v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue));

async function main(): Promise<void> {
  const definitions = validateDefinitions([...QUESTIONNAIRES], SEGMENTS.map((s) => s.slug));

  await prisma.$transaction(
    async (tx) => {
      for (const s of SEGMENTS) {
        await tx.segment.upsert({
          where: { slug: s.slug },
          update: { name: s.name, description: s.description },
          create: { slug: s.slug, name: s.name, description: s.description },
        });
      }

      const chavesNoArquivo = new Set<string>();
      for (const def of definitions) {
        const segment = def.segmentSlug ? await tx.segment.findUniqueOrThrow({ where: { slug: def.segmentSlug } }) : null;
        const dados = { title: def.title, description: def.description ?? null, kind: def.kind, version: def.version, segmentId: segment?.id ?? null };
        const q = await tx.questionnaire.upsert({ where: { slug: def.slug }, update: dados, create: { slug: def.slug, ...dados } });

        for (const [i, sec] of def.sections.entries()) {
          const secao = await tx.questionnaireSection.upsert({
            where: { questionnaireId_key: { questionnaireId: q.id, key: sec.key } },
            update: { title: sec.title, description: sec.description ?? null, order: i + 1 },
            create: { questionnaireId: q.id, key: sec.key, title: sec.title, description: sec.description ?? null, order: i + 1 },
          });
          for (const [j, p] of sec.questions.entries()) {
            chavesNoArquivo.add(p.key);
            const campos = {
              sectionId: secao.id,
              title: p.title,
              description: p.description ?? null,
              type: p.type,
              required: p.required,
              order: j + 1,
              options: json(p.options),
              showIf: json(p.showIf),
            };
            await tx.question.upsert({ where: { key: p.key }, update: campos, create: { key: p.key, ...campos } });
          }
        }
        await tx.questionnaireSection.deleteMany({ where: { questionnaireId: q.id, key: { notIn: def.sections.map((s) => s.key) } } });
      }

      await tx.question.deleteMany({ where: { key: { notIn: [...chavesNoArquivo] } } });
      await tx.questionnaire.deleteMany({ where: { slug: { notIn: definitions.map((d) => d.slug) } } });
    },
    { timeout: 120_000, maxWait: 20_000 },
  );

  const [segmentos, questionarios, perguntas] = await Promise.all([prisma.segment.count(), prisma.questionnaire.count(), prisma.question.count()]);
  console.log(`Seed concluído: ${segmentos} segmentos, ${questionarios} questionários, ${perguntas} perguntas.`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
