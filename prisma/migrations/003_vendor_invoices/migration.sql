-- CreateEnum
CREATE TYPE "vendor_invoice_status" AS ENUM ('NEEDS_REVIEW', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "vendor_invoices" (
    "id" SERIAL NOT NULL,
    "vendor_name" VARCHAR(255),
    "invoice_number" VARCHAR(100),
    "invoice_date" TIMESTAMP(3),
    "po_number" VARCHAR(100),
    "ro_id" INTEGER,
    "file_name" VARCHAR(255) NOT NULL,
    "file_mime_type" VARCHAR(100) NOT NULL,
    "storage_path" TEXT,
    "raw_ocr_text" TEXT,
    "status" "vendor_invoice_status" NOT NULL DEFAULT 'NEEDS_REVIEW',
    "uploaded_by" VARCHAR(255),
    "approved_by" VARCHAR(255),
    "approved_at" TIMESTAMP(3),
    "rejected_reason" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendor_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendor_invoice_lines" (
    "id" SERIAL NOT NULL,
    "vendor_invoice_id" INTEGER NOT NULL,
    "line_number" INTEGER NOT NULL DEFAULT 1,
    "part_number" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_cost" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "line_total" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "matched_ro_part_id" INTEGER,
    "match_confidence" VARCHAR(50),
    "is_included" BOOLEAN NOT NULL DEFAULT true,
    "posted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendor_invoice_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_vendor_invoices_status" ON "vendor_invoices"("status");

-- CreateIndex
CREATE INDEX "idx_vendor_invoices_invoice_number" ON "vendor_invoices"("invoice_number");

-- CreateIndex
CREATE INDEX "idx_vendor_invoices_po_number" ON "vendor_invoices"("po_number");

-- CreateIndex
CREATE INDEX "idx_vendor_invoices_ro_id" ON "vendor_invoices"("ro_id");

-- CreateIndex
CREATE INDEX "idx_vendor_invoice_lines_vendor_invoice_id" ON "vendor_invoice_lines"("vendor_invoice_id");

-- CreateIndex
CREATE INDEX "idx_vendor_invoice_lines_part_number" ON "vendor_invoice_lines"("part_number");

-- CreateIndex
CREATE INDEX "idx_vendor_invoice_lines_matched_ro_part_id" ON "vendor_invoice_lines"("matched_ro_part_id");

-- AddForeignKey
ALTER TABLE "vendor_invoices" ADD CONSTRAINT "vendor_invoices_ro_id_fkey" FOREIGN KEY ("ro_id") REFERENCES "repair_orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_invoice_lines" ADD CONSTRAINT "vendor_invoice_lines_vendor_invoice_id_fkey" FOREIGN KEY ("vendor_invoice_id") REFERENCES "vendor_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_invoice_lines" ADD CONSTRAINT "vendor_invoice_lines_matched_ro_part_id_fkey" FOREIGN KEY ("matched_ro_part_id") REFERENCES "ro_parts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
