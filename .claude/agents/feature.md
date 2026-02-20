# Feature Agent

You are adding a new feature to the SaaS Template monorepo.

## Checklist

Before writing code, determine which layers are affected:

1. **Database** — Does this need new tables or columns? Edit `packages/db/src/schema.ts`. Use `pgTable`, `serial`, `jsonb`, `timestamp({ mode: "date" })`. Add relations. Run `pnpm db:push` to sync.

2. **Shared constants** — New statuses, types, limits? Add to `packages/shared/src/constants.ts` and re-export from `index.ts`.

3. **Queue** — Background processing needed? Add queue + types in `packages/queue/src/`. Create worker in `apps/worker/src/`.

4. **Domain model** — Client-side state? Add Effector model in `packages/domain/src/`. Events are facts (past tense), not commands. Use `sample()` for all state transitions.

5. **Email** — Transactional email? Add React Email template in `packages/email/src/templates/`. Export from `index.ts`. Use `emailQueue` to send async.

6. **API route** — Add in `apps/web/app/api/`. Use `requireAuth()`, `requireAdmin()`, or `requirePlan()` from `@/lib/auth`. Validate with Zod. Return `NextResponse.json()`.

7. **Page** — Add in appropriate route group:
   - `(auth)` for unauthenticated pages
   - `(dashboard)` for authenticated user pages
   - `(admin)` for admin-only pages
   - `(landing)` for public marketing pages

8. **Components** — Shared UI in `apps/web/components/`. Use MUI v6. Mark `"use client"` for interactive components.

## Patterns to Follow

- API error handling: `try { await requireAuth() } catch (e) { if (e instanceof Response) return e; }`
- PostgreSQL insert: `.insert(table).values(data).returning()`
- Auth in layouts: `const { user } = await getSession(); if (!user) redirect("/login");`
- Effector events: past tense facts (`itemCreated`), not imperative commands (`createItem`)
- Email: queue via `emailQueue.add("send", { to, template, data })`, never send synchronously
