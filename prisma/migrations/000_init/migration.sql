-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('OWNER', 'TECHNICIAN', 'PRODUCTION_MANAGER', 'PARTS_MANAGER', 'ESTIMATOR');

-- CreateEnum
CREATE TYPE "ro_status" AS ENUM ('Active', 'Awaiting Estimate Alignment', 'Closed');

-- CreateEnum
CREATE TYPE "part_status" AS ENUM ('Pending Match', 'Pending Stock Allocation', 'Allocated', 'Needs Ordering', 'Ordered', 'Arrived');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "name" VARCHAR(255),
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL DEFAULT 'TECHNICIAN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory" (
    "id" SERIAL NOT NULL,
    "part_number" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "manufacturer" VARCHAR(100),
    "category" VARCHAR(100),
    "vin_prefix" VARCHAR(20),
    "bin_location" VARCHAR(100),
    "quantity_on_hand" INTEGER NOT NULL DEFAULT 0,
    "reorder_point" INTEGER NOT NULL DEFAULT 0,
    "cost_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "ccc_list_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "image_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "repair_orders" (
    "id" SERIAL NOT NULL,
    "ro_number" VARCHAR(50) NOT NULL,
    "customer_name" VARCHAR(255),
    "vin" VARCHAR(17) NOT NULL,
    "vehicle_year_make_model" VARCHAR(255),
    "status" "ro_status" NOT NULL DEFAULT 'Active',
    "target_completion_date" TIMESTAMP(3),
    "closed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "repair_orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ro_parts" (
    "id" SERIAL NOT NULL,
    "ro_id" INTEGER NOT NULL,
    "part_number" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "quantity_requested" INTEGER NOT NULL DEFAULT 1,
    "quantity_allocated" INTEGER NOT NULL DEFAULT 0,
    "cost_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "ccc_list_price" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "status" "part_status" NOT NULL DEFAULT 'Pending Match',
    "is_in_ems" BOOLEAN NOT NULL DEFAULT false,
    "is_physically_used" BOOLEAN NOT NULL DEFAULT false,
    "added_by_user" VARCHAR(100) NOT NULL DEFAULT 'EMS',
    "purchase_order_number" VARCHAR(100),
    "procurement_source" VARCHAR(50),
    "estimated_delivery" TIMESTAMP(3),
    "carrier_status" VARCHAR(100) NOT NULL DEFAULT 'Ordered',
    "is_delayed" BOOLEAN NOT NULL DEFAULT false,
    "allocated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ro_parts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leakage_logs" (
    "id" SERIAL NOT NULL,
    "ro_id" INTEGER NOT NULL,
    "leaked_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "recovered_amount" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "logged_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leakage_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- CreateIndex
CREATE UNIQUE INDEX "inventory_part_number_key" ON "inventory"("part_number");

-- CreateIndex
CREATE INDEX "idx_inventory_part_number" ON "inventory"("part_number");

-- CreateIndex
CREATE INDEX "idx_inventory_vin_prefix" ON "inventory"("vin_prefix");

-- CreateIndex
CREATE INDEX "idx_inventory_manufacturer" ON "inventory"("manufacturer");

-- CreateIndex
CREATE UNIQUE INDEX "repair_orders_ro_number_key" ON "repair_orders"("ro_number");

-- CreateIndex
CREATE INDEX "idx_repair_orders_ro_number" ON "repair_orders"("ro_number");

-- CreateIndex
CREATE INDEX "idx_repair_orders_vin" ON "repair_orders"("vin");

-- CreateIndex
CREATE INDEX "idx_repair_orders_status" ON "repair_orders"("status");

-- CreateIndex
CREATE INDEX "idx_ro_parts_lookup" ON "ro_parts"("ro_id", "part_number");

-- CreateIndex
CREATE INDEX "idx_ro_parts_part_number" ON "ro_parts"("part_number");

-- CreateIndex
CREATE INDEX "idx_ro_parts_status" ON "ro_parts"("status");

-- CreateIndex
CREATE INDEX "idx_ro_parts_po" ON "ro_parts"("purchase_order_number");

-- CreateIndex
CREATE INDEX "idx_leakage_logs_ro_id" ON "leakage_logs"("ro_id");

-- AddForeignKey
ALTER TABLE "ro_parts" ADD CONSTRAINT "ro_parts_ro_id_fkey" FOREIGN KEY ("ro_id") REFERENCES "repair_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leakage_logs" ADD CONSTRAINT "leakage_logs_ro_id_fkey" FOREIGN KEY ("ro_id") REFERENCES "repair_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
