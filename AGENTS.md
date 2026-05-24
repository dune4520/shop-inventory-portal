# AGENTS.md

## Cursor Cloud specific instructions

### Tech stack
- **Framework:** Next.js 16 (App Router) + TypeScript + Tailwind CSS
- **ORM:** Prisma 7 with `@prisma/adapter-pg` driver adapter and PostgreSQL
- **Auth:** NextAuth.js v4 with bcrypt password hashing
- **Package manager:** npm (lockfile: `package-lock.json`)

### PostgreSQL requirement
PostgreSQL must be running locally on port 5432 before starting the dev server or running migrations. Start it with:
```
sudo service postgresql start
```
The database name is `body_shop_inventory` with user `postgres` / password `postgres`.

### Prisma 7 gotchas
- The datasource URL lives in `prisma.config.ts`, **not** in `prisma/schema.prisma`. The schema `datasource` block has only `provider`, no `url`.
- `PrismaClient` must be constructed with a `@prisma/adapter-pg` driver adapter (see `src/lib/prisma.ts`). Do not use `datasourceUrl` or `datasources` options — they are removed in Prisma 7.
- After changing the schema run: `npx prisma migrate dev` then `npx prisma generate`.

### Common commands
See `package.json` scripts. Key ones:
| Command | Purpose |
|---|---|
| `npm run dev` | Start dev server (port 3000) |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run prisma:generate` | Generate Prisma client |
| `npm run prisma:migrate` | Run migrations |
| `npx prisma db seed` | Seed database (creates owner/manager/tech users) |

### Seeded test accounts
| Email | Password | Role |
|---|---|---|
| owner@yourshop.com | OwnerSecurePass123 | OWNER |
| manager@yourshop.com | ManagerSecurePass456 | PRODUCTION_MANAGER |
| tech@yourshop.com | TechPass789 | TECHNICIAN |
