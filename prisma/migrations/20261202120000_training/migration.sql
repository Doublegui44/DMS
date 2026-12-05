-- Phase 13 — training (D-089) and one transaction id per command (D-090).
-- Hand-edited: each "txId" column is added empty, then given its default, so that existing rows
-- keep NULL instead of all sharing the id of this migration's transaction.

-- AlterTable
ALTER TABLE "audit_log" ADD COLUMN     "txId" BIGINT;
ALTER TABLE "audit_log" ALTER COLUMN "txId" SET DEFAULT txid_current();

-- AlterTable
ALTER TABLE "customer" ADD COLUMN     "isTraining" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "domain_event" ADD COLUMN     "txId" BIGINT;
ALTER TABLE "domain_event" ALTER COLUMN "txId" SET DEFAULT txid_current();

-- AlterTable
ALTER TABLE "part_movement" ADD COLUMN     "txId" BIGINT;
ALTER TABLE "part_movement" ALTER COLUMN "txId" SET DEFAULT txid_current();

-- CreateTable
CREATE TABLE "training_profile" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "roleKey" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "activeMissionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_run" (
    "id" TEXT NOT NULL,
    "profileId" TEXT NOT NULL,
    "missionId" TEXT NOT NULL,
    "siteId" TEXT NOT NULL,
    "userId" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "setup" JSONB NOT NULL DEFAULT '{}',
    "acks" JSONB NOT NULL DEFAULT '{}',
    "quiz" JSONB,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "training_run_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "training_run_profileId_missionId_key" ON "training_run"("profileId", "missionId");

-- CreateIndex
CREATE INDEX "audit_log_action_at_idx" ON "audit_log"("action", "at");

-- CreateIndex
CREATE INDEX "audit_log_txId_idx" ON "audit_log"("txId");

-- CreateIndex
CREATE INDEX "domain_event_type_createdAt_idx" ON "domain_event"("type", "createdAt");

-- CreateIndex
CREATE INDEX "domain_event_txId_idx" ON "domain_event"("txId");

-- CreateIndex
CREATE INDEX "part_movement_txId_idx" ON "part_movement"("txId");

-- AddForeignKey
ALTER TABLE "training_run" ADD CONSTRAINT "training_run_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "training_profile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

