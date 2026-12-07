-- Motor de questionários: questionários (universal e por segmento), seções e perguntas.

-- CreateEnum
CREATE TYPE "questionnaire_kind" AS ENUM ('UNIVERSAL', 'SEGMENT');

-- CreateEnum
CREATE TYPE "question_type" AS ENUM ('SHORT_TEXT', 'LONG_TEXT', 'NUMBER', 'CURRENCY', 'BOOLEAN', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'DATE', 'EMAIL', 'PHONE');

-- AlterTable: slug estável dos segmentos. Preenche os segmentos já cadastrados antes de tornar a coluna obrigatória.
ALTER TABLE "segments" ADD COLUMN "slug" TEXT;
UPDATE "segments" SET "slug" = CASE "name"
    WHEN 'Comércio' THEN 'comercio'
    WHEN 'Restaurante' THEN 'restaurante'
    WHEN 'Salão de beleza' THEN 'salao-de-beleza'
    WHEN 'Prestação de serviços' THEN 'prestacao-de-servicos'
    WHEN 'Clínica' THEN 'clinica'
    WHEN 'Educação' THEN 'educacao'
    WHEN 'Outros' THEN 'outros'
    ELSE 'segmento-' || left("id"::text, 8)
END;
ALTER TABLE "segments" ALTER COLUMN "slug" SET NOT NULL;

-- CreateTable
CREATE TABLE "questionnaires" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "kind" "questionnaire_kind" NOT NULL,
    "segment_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "questionnaires_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questionnaire_sections" (
    "id" UUID NOT NULL,
    "questionnaire_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "questionnaire_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "questions" (
    "id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "type" "question_type" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "order" INTEGER NOT NULL,
    "options" JSONB,
    "show_if" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "questions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "questionnaires_slug_key" ON "questionnaires"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "questionnaires_segment_id_key" ON "questionnaires"("segment_id");

-- CreateIndex
CREATE INDEX "questionnaire_sections_questionnaire_id_order_idx" ON "questionnaire_sections"("questionnaire_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "questionnaire_sections_questionnaire_id_key_key" ON "questionnaire_sections"("questionnaire_id", "key");

-- CreateIndex
CREATE UNIQUE INDEX "questions_key_key" ON "questions"("key");

-- CreateIndex
CREATE INDEX "questions_section_id_order_idx" ON "questions"("section_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "segments_slug_key" ON "segments"("slug");

-- AddForeignKey
ALTER TABLE "questionnaires" ADD CONSTRAINT "questionnaires_segment_id_fkey" FOREIGN KEY ("segment_id") REFERENCES "segments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questionnaire_sections" ADD CONSTRAINT "questionnaire_sections_questionnaire_id_fkey" FOREIGN KEY ("questionnaire_id") REFERENCES "questionnaires"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "questions" ADD CONSTRAINT "questions_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "questionnaire_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

