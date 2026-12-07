-- Autenticação de administradores (sessões), status dos briefings e validade dos links públicos.

-- Status: PENDING passa a CREATED; novo EXPIRED.
CREATE TYPE "briefing_status_new" AS ENUM ('CREATED', 'IN_PROGRESS', 'SUBMITTED', 'EXPIRED');
ALTER TABLE "briefings" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "briefings" ALTER COLUMN "status" TYPE "briefing_status_new"
    USING (CASE "status"::text WHEN 'PENDING' THEN 'CREATED' ELSE "status"::text END)::"briefing_status_new";
ALTER TYPE "briefing_status" RENAME TO "briefing_status_old";
ALTER TYPE "briefing_status_new" RENAME TO "briefing_status";
DROP TYPE "briefing_status_old";
ALTER TABLE "briefings" ALTER COLUMN "status" SET DEFAULT 'CREATED';

-- Nome da empresa obrigatório (briefings antigos sem empresa recebem o nome do cliente).
UPDATE "briefings" SET "company_name" = "client_name" WHERE "company_name" IS NULL;
ALTER TABLE "briefings" ALTER COLUMN "company_name" SET NOT NULL;

ALTER TABLE "briefings" ADD COLUMN "link_expires_at" TIMESTAMP(3),
ADD COLUMN "started_at" TIMESTAMP(3);
CREATE INDEX "briefings_created_at_idx" ON "briefings"("created_at");

-- Sessões de administrador.
CREATE TABLE "admin_sessions" (
    "id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "admin_user_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_sessions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "admin_sessions_token_hash_key" ON "admin_sessions"("token_hash");
CREATE INDEX "admin_sessions_admin_user_id_idx" ON "admin_sessions"("admin_user_id");
CREATE INDEX "admin_sessions_expires_at_idx" ON "admin_sessions"("expires_at");
ALTER TABLE "admin_sessions" ADD CONSTRAINT "admin_sessions_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
