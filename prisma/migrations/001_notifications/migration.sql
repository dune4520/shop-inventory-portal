-- CreateEnum
CREATE TYPE "notification_type" AS ENUM ('INFO', 'SUCCESS', 'WARNING', 'ALERT');

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "message" TEXT NOT NULL,
    "type" "notification_type" NOT NULL DEFAULT 'INFO',
    "target_role" "user_role",
    "recipient_email" VARCHAR(255),
    "action_url" TEXT,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_notifications_target_role_read_at" ON "notifications"("target_role", "read_at");

-- CreateIndex
CREATE INDEX "idx_notifications_recipient_email_read_at" ON "notifications"("recipient_email", "read_at");

-- CreateIndex
CREATE INDEX "idx_notifications_created_at" ON "notifications"("created_at");
