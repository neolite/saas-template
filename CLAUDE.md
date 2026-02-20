# SaaS Template — Claude Instructions

## Project Overview

Production SaaS monorepo: Next.js 15 + MUI v6 + Effector v23 + Fastify v5 + Drizzle + PostgreSQL + BullMQ + Lucia v3 + Stripe + Resend + Caddy.

Namespace: `@saas-app/*`. Container prefix: `sa-*`. Session cookie: `sa_session`. DB: `saas_app`.

## Architecture Rules

### Monorepo Structure
- `packages/` — shared libs (db, queue, shared, domain, email). Never import `apps/` from `packages/`.
- `apps/web` — Next.js 15 App Router. Route groups: `(landing)`, `(auth)`, `(dashboard)`, `(admin)`.
- `apps/worker` — Fastify + BullMQ consumers. No Next.js imports here.
- Turborepo orchestrates builds. `^build` in dependsOn means packages build before apps.

### Database (Drizzle + PostgreSQL)
- Schema: `packages/db/src/schema.ts`. Uses `pgTable`, `serial`, `jsonb`, `timestamp({ mode: "date" })`.
- Client: `packages/db/src/client.ts`. Pool with `pg.Pool`.
- All tables use `createdAt`/`updatedAt` timestamps.
- Relations defined with Drizzle `relations()` for type-safe queries.
- Insert returns with `.returning()` (PostgreSQL), NOT `insertId` (MySQL pattern).
- Run `pnpm db:push` to sync schema. `pnpm db:generate` + `pnpm db:migrate` for migrations.

### Auth (Lucia v3)
- Config: `packages/db/src/lucia.ts`. Cookie: `sa_session`, 30 day expiry.
- `getUserAttributes` exposes: `email`, `role`, `emailVerifiedAt`.
- Auth helpers in `apps/web/lib/auth.ts`:
  - `getSession()` — `cache()` wrapped, used in Server Components and API routes.
  - `requireAuth()` — throws `Response(401)`. Catch with `if (e instanceof Response) return e`.
  - `requireAdmin()` — throws `Response(403)`.
  - `requirePlan()` — throws `Response(403)` if no active subscription.
- Middleware (`apps/web/middleware.ts`) only checks cookie presence (Edge Runtime). Full validation in `getSession()`.

### API Route Pattern
```typescript
export async function POST(request: NextRequest) {
  let user: { id: number };
  try {
    const auth = await requireAuth();
    user = auth.user;
  } catch (e) {
    if (e instanceof Response) return e;
    return new Response("Unauthorized", { status: 401 });
  }
  // ... business logic
}
```
- Zod for input validation.
- Return `NextResponse.json()`.
- Webhook routes use `request.text()` for raw body (Stripe signature).

### Effector (Domain Logic)
- Located in `packages/domain/src/item-list/`.
- Events are FACTS, not commands: `itemAdded`, `itemDeleted` (not `addItem`, `deleteItem`).
- All state transitions via `sample({ clock, source, fn, target })`.
- No `useEffect` for coordination. UI emits events, graph handles the rest.
- `$activeItem` derived via `combine()`.
- Init bridge in `apps/web/src/features/items/init.ts`.

### Background Jobs
- Queues defined in `packages/queue/src/queues.ts`: `itemProcessingQueue`, `emailQueue`.
- Workers in `apps/worker/src/`: extend `BaseProcessor` for item processing.
- `BaseProcessor` pattern: `prepare()` → `process()` → `complete()`/`fail()`. Checks job cancellation. Retries with exponential backoff.
- SSE via Redis pub/sub: worker publishes to `job:status:{userId}`, web subscribes in `/api/stream`.

### Email
- Templates in `packages/email/src/templates/` — React Email components.
- Sent async via `emailQueue` → `emailWorker`.
- 4 templates: `welcome`, `verify-email`, `reset-password`, `subscription-confirmation`.

### Stripe Billing
- Client: `apps/web/lib/stripe.ts`.
- Webhook: `apps/web/app/api/billing/webhook/route.ts` — handles 4 events.
- Plans seeded by `init.sh`. Item limits enforced in POST `/api/items`.

### UI (MUI v6)
- Theme: `apps/web/lib/theme.ts` (dark zinc primary, indigo secondary).
- Use `"use client"` for interactive components. Server Components by default.
- `AppRouterCacheProvider` for Emotion SSR in `app/layout.tsx`.

### Next.js Config
- `serverExternalPackages` and webpack externals for Node.js-native packages (pg, bullmq, ioredis, lucia, stripe, resend).
- `transpilePackages` for all `@saas-app/*` workspace packages.

## Commands

```bash
pnpm dev            # Start all (web:3000 + worker:4000)
pnpm dev:web        # Web only
pnpm dev:worker     # Worker only
pnpm build          # Build all
pnpm typecheck      # TypeScript check
pnpm db:push        # Push schema to DB
pnpm db:generate    # Generate migration
pnpm db:studio      # Drizzle Studio
./init.sh           # Full dev setup
./deploy.sh         # VPS production deploy
```

## Key Files

| File | Purpose |
|------|---------|
| `packages/db/src/schema.ts` | All 9 database tables |
| `packages/db/src/lucia.ts` | Lucia v3 auth config |
| `packages/domain/src/item-list/model.ts` | Effector domain model |
| `packages/queue/src/queues.ts` | BullMQ queue definitions |
| `packages/email/src/templates/*.tsx` | Email templates |
| `apps/web/lib/auth.ts` | Auth helpers (getSession, requireAuth, requireAdmin, requirePlan) |
| `apps/web/lib/stripe.ts` | Stripe SDK init |
| `apps/web/middleware.ts` | Route protection (cookie check) |
| `apps/web/app/api/billing/webhook/route.ts` | Stripe webhook handler |
| `apps/web/app/api/stream/route.ts` | SSE endpoint |
| `apps/worker/src/BaseProcessor.ts` | Abstract job processor |
| `caddy/Caddyfile` | Reverse proxy config |
| `docker-compose.yml` | Dev services (PG + Redis) |
| `docker-compose.prod.yml` | Production (PG + Redis + Web + Worker + Caddy) |

## Conventions

- Package names: `@saas-app/{db,queue,shared,domain,email}`
- Container names: `sa-{postgres,redis,web,worker,caddy}`
- DB table names: snake_case (`email_verification_tokens`, `job_tasks`)
- TypeScript strict mode everywhere.
- No default exports for non-page/layout files.
- API errors as `{ error: string }` JSON with appropriate HTTP status.
