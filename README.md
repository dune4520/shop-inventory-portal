# Body Shop Inventory Portal

A full-stack business web portal built with Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, and PostgreSQL.

## Getting Started

1. Install Node.js and npm.
2. Install dependencies:

```bash
npm install
```

3. Copy `.env.example` to `.env` and update `DATABASE_URL` for your PostgreSQL database.
4. Apply the database schema, generate the Prisma client, and seed starter users:

```bash
npm run prisma:migrate
npm run prisma:generate
npm run prisma:seed
```

5. Start the development server:

```bash
npm run dev
```

## Database

The Prisma schema in `prisma/schema.prisma` defines the PostgreSQL database foundation for:

- `users`
- `inventory`
- `repair_orders`
- `ro_parts`
- `leakage_logs`

The initial SQL migration is available at `prisma/migrations/000_init/migration.sql`.

### User roles

Starter user roles are included for the shop workflow:

- `OWNER`
- `TECHNICIAN`
- `PRODUCTION_MANAGER`
- `PARTS_MANAGER`
- `ESTIMATOR`

The seed script creates starter accounts using safe placeholder passwords. Override them before seeding by setting these environment variables:

```bash
SEED_OWNER_PASSWORD="your-owner-password"
SEED_MANAGER_PASSWORD="your-manager-password"
SEED_PARTS_MANAGER_PASSWORD="your-parts-password"
SEED_TECH_PASSWORD="your-tech-password"
SEED_ESTIMATOR_PASSWORD="your-estimator-password"
npm run prisma:seed
```

### Inventory performance

The inventory table is indexed on `part_number` and `vin_prefix` so large part catalogs can be searched quickly by barcode, part number, or vehicle prefix.
