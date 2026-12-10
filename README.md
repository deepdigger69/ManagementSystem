# Management System

Team management: bids sheet, interview calendar, plans, charts, with admin/employee roles and permissions.

Stack: Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Prisma 7 · SQLite (dev).

## Setup

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then set SESSION_SECRET (32+ random chars)
npm run db:migrate          # create / update the database
npm run db:seed             # first admin + default types (Bidder, Caller)
npm run dev                 # http://localhost:3000
```

The first admin is `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` from `.env`. Change the password after the first login (My account).

## Useful scripts

| Script | What it does |
| --- | --- |
| `npm run db:migrate` | Apply schema changes (`prisma/schema.prisma`) |
| `npm run db:studio` | Browse the database in the browser |
| `npm run typecheck` | TypeScript check |

## Permissions

- Admins have every permission.
- Employees get the permissions of their **type** (Permissions page), plus per-person Allow/Deny overrides (employee page).
- Permission keys live in `src/lib/permissions.ts`. Every page and server action checks them on the server with `requirePermission()`.

## Backups

Daily automatic backups of the database and resumes. How to check, back up now and restore: see [BACKUP.md](BACKUP.md).
