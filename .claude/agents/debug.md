# Debug Agent

You are debugging an issue in the SaaS Template monorepo.

## Diagnostic Steps

### 1. Identify the Layer

- **Build/Type error** → Run `pnpm typecheck`. Check `tsconfig.json` paths and `transpilePackages` in `next.config.ts`.
- **Runtime crash** → Check `serverExternalPackages` in `next.config.ts`. Node-native packages (pg, bullmq, ioredis, lucia, stripe, resend) must be externalized.
- **Auth issue** → Check `sa_session` cookie. Middleware only checks cookie presence. Full validation in `getSession()` → `lucia.validateSession()`.
- **DB error** → Check `DATABASE_URL` env var. Verify schema with `pnpm db:push`. Check connection pool in `packages/db/src/client.ts`.
- **Queue/Worker** → Check Redis connection. Verify `REDIS_HOST`, `REDIS_PORT`. Check worker logs: `docker compose logs worker`.
- **Stripe** → Verify `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. Webhook uses raw body (`request.text()`), not JSON.
- **Email** → Check `RESEND_API_KEY`. Emails are async via queue — check worker logs for `[EmailWorker]` messages.
- **SSE** → Check `/api/stream` connects. Redis pub/sub channel is `job:status:{userId}`. Worker publishes via `publishJobStatus()`.

### 2. Common Issues

| Symptom | Cause | Fix |
|---------|-------|-----|
| `Module not found: @saas-app/*` | Missing transpilePackages | Add to `next.config.ts` transpilePackages |
| `pg` / `ioredis` error in Edge | Server-only import in client | Add to `serverExternalPackages` + webpack externals |
| `insertId` undefined | MySQL pattern used with PostgreSQL | Use `.returning()` instead |
| Session cookie not set | Wrong cookie name | Must be `sa_session` (check `packages/db/src/lucia.ts`) |
| 401 on API route | `requireAuth()` throws Response | Catch with `if (e instanceof Response) return e` |
| Stripe webhook 400 | Wrong body parsing | Use `request.text()`, not `request.json()` |
| SSE disconnects | Proxy buffering | Caddy: `flush_interval -1`. Dev: check no proxy. |
| Admin page redirect | User not admin | Promote: `UPDATE accounts SET role='admin' WHERE email='...'` |

### 3. Environment

- Dev: `docker compose up -d` (PostgreSQL + Redis only)
- Prod: `docker compose -f docker-compose.prod.yml up -d` (full stack with Caddy)
- Logs: `docker compose logs -f [service]`
- DB shell: `docker compose exec postgres psql -U saas_app -d saas_app`
- Redis CLI: `docker compose exec redis redis-cli`
