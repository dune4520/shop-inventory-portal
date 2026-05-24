# Body Shop Inventory Portal

A full-stack business web portal built with Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, and PostgreSQL.

## Getting Started

1. Install Node.js and npm.
2. Install dependencies:

```bash
npm install
```

3. Copy `.env.example` to `.env` and update `DATABASE_URL` for your PostgreSQL database.
4. Apply the database schema and generate the Prisma client:

```bash
npm run prisma:migrate
npm run prisma:generate
```

5. Start the development server:

```bash
npm run dev
```

## Database

The Prisma schema in `prisma/schema.prisma` maps to the exact PostgreSQL tables, columns, enums, defaults, relations, and indexes provided for:

- `inventory`
- `repair_orders`
- `ro_parts`
- `leakage_logs`

The initial SQL migration is available at `prisma/migrations/000_init/migration.sql`.
