-- Análise de requisitos por IA (histórico de versões) e correções do administrador.

-- CreateEnum
CREATE TYPE "analysis_status" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');

-- CreateTable
CREATE TABLE "briefing_analyses" (
    "id" UUID NOT NULL,
    "briefing_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "analysis_status" NOT NULL DEFAULT 'PROCESSING',
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "result" JSONB,
    "review" JSONB,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by_id" UUID,
    "input_hash" TEXT,
    "usage" JSONB,
    "error_code" TEXT,
    "error_message" TEXT,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),

    CONSTRAINT "briefing_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "briefing_corrections" (
    "id" UUID NOT NULL,
    "briefing_id" UUID NOT NULL,
    "question_key" TEXT,
    "text" TEXT NOT NULL,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "briefing_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "briefing_analyses_briefing_id_started_at_idx" ON "briefing_analyses"("briefing_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "briefing_analyses_briefing_id_version_key" ON "briefing_analyses"("briefing_id", "version");

-- CreateIndex
CREATE INDEX "briefing_corrections_briefing_id_created_at_idx" ON "briefing_corrections"("briefing_id", "created_at");

-- AddForeignKey
ALTER TABLE "briefing_analyses" ADD CONSTRAINT "briefing_analyses_briefing_id_fkey" FOREIGN KEY ("briefing_id") REFERENCES "briefings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "briefing_analyses" ADD CONSTRAINT "briefing_analyses_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "briefing_corrections" ADD CONSTRAINT "briefing_corrections_briefing_id_fkey" FOREIGN KEY ("briefing_id") REFERENCES "briefings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "briefing_corrections" ADD CONSTRAINT "briefing_corrections_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

