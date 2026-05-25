-- CreateEnum
CREATE TYPE "invoice_status" AS ENUM ('DRAFT', 'READY', 'SYNCED', 'ERROR');

-- CreateTable
CREATE TABLE "invoices" (
    "id" SERIAL NOT NULL,
    "ro_id" INTEGER NOT NULL,
    "invoice_number" VARCHAR(100) NOT NULL,
    "customer_name" VARCHAR(255),
    "status" "invoice_status" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "qb_customer_id" VARCHAR(100),
    "qb_invoice_id" VARCHAR(100),
    "qb_sync_token" VARCHAR(100),
    "qb_last_sync_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice_lines" (
    "id" SERIAL NOT NULL,
    "invoice_id" INTEGER NOT NULL,
    "ro_part_id" INTEGER,
    "part_number" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoice_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "invoices_invoice_number_key" ON "invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "idx_invoices_ro_id" ON "invoices"("ro_id");

-- CreateIndex
CREATE INDEX "idx_invoices_qb_invoice_id" ON "invoices"("qb_invoice_id");

-- CreateIndex
CREATE INDEX "idx_invoice_lines_invoice_id" ON "invoice_lines"("invoice_id");

-- CreateIndex
CREATE INDEX "idx_invoice_lines_ro_part_id" ON "invoice_lines"("ro_part_id");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_ro_id_fkey" FOREIGN KEY ("ro_id") REFERENCES "repair_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoice_lines" ADD CONSTRAINT "invoice_lines_ro_part_id_fkey" FOREIGN KEY ("ro_part_id") REFERENCES "ro_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
