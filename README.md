# SaaS Template

Production-ready SaaS monorepo template. Auth, billing, background jobs, admin panel, email — all wired together.

## Stack

| Layer | Tech |
|-------|------|
| **Monorepo** | pnpm + Turborepo |
| **Frontend** | Next.js 15 (App Router), MUI v6, Effector v23 |
| **Backend** | Next.js API Routes, Fastify v5 (worker) |
| **Database** | PostgreSQL 16, Drizzle ORM |
| **Queue** | BullMQ + Redis 7 |
| **Auth** | Lucia v3 (sessions, cookies) |
| **Billing** | Stripe (Checkout, Portal, Webhooks) |
| **Email** | Resend + React Email |
| **Reverse Proxy** | Caddy (auto-SSL) |
| **Containers** | Docker Compose |

## Project Structure

```
saas-template/
├── apps/
│   ├── web/                        # Next.js 15 frontend + API
│   │   ├── app/
│   │   │   ├── (landing)/          # Landing page
│   │   │   ├── (auth)/             # Login, register, forgot/reset password
│   │   │   ├── (dashboard)/        # Items CRUD, billing, account settings
│   │   │   ├── (admin)/            # Admin dashboard, users, jobs
│   │   │   └── api/
│   │   │       ├── auth/           # Login, register, logout, verify-email, forgot/reset
│   │   │       ├── items/          # CRUD with plan-based limits
│   │   │       ├── billing/        # Stripe checkout, portal, webhook, plans
│   │   │       ├── admin/          # Users + jobs management
│   │   │       ├── stream/         # SSE via Redis pub/sub
│   │   │       ├── me/             # Current user + subscription
│   │   │       └── health/         # Health check
│   │   ├── lib/                    # auth, redis, stripe, theme, params
│   │   ├── components/             # LogoutButton, PlanGate, SubscriptionBadge
│   │   └── src/features/items/     # Effector init bridge
│   └── worker/                     # BullMQ consumer (Fastify)
│       └── src/
│           ├── index.ts            # Fastify entry
│           ├── redis.ts            # Redis publisher for SSE
│           ├── BaseProcessor.ts    # Abstract job processor with retry
│           ├── itemProcessingWorker.ts
│           └── emailWorker.ts
├── packages/
│   ├── db/                         # Drizzle schema + client + Lucia adapter
│   │   └── src/
│   │       ├── schema.ts           # 9 tables (accounts, sessions, tokens, plans, subscriptions, items, jobs, job_tasks)
│   │       ├── client.ts           # PostgreSQL pool + Drizzle
│   │       └── lucia.ts            # Lucia v3 config (sa_session cookie)
│   ├── domain/                     # Effector business logic
│   │   └── src/item-list/          # Items model (events → samples → stores)
│   ├── queue/                      # BullMQ queue definitions
│   │   └── src/                    # item_processing + email queues + types
│   ├── shared/                     # Constants (statuses, roles, limits)
│   └── email/                      # Resend client + React Email templates
│       └── src/templates/          # welcome, verify-email, reset-password, subscription-confirmation
├── caddy/Caddyfile                 # Reverse proxy with auto-SSL, rate limiting, SSE support
├── docker-compose.yml              # Dev: PostgreSQL + Redis
├── docker-compose.prod.yml         # Prod: PG + Redis + Web + Worker + Caddy
├── init.sh                         # Dev setup script
└── deploy.sh                       # VPS deploy script
```

## Quick Start

```bash
# 1. Clone
git clone git@github.com:neolite/saas-template.git
cd saas-template

# 2. Setup (creates .env, installs deps, starts Docker, pushes schema, seeds plans)
./init.sh

# 3. Dev
pnpm dev
# web → http://localhost:3000
# worker → http://localhost:4000
```

## Database

9 tables:

| Table | Purpose |
|-------|---------|
| `accounts` | Users with role (user/admin), stripeCustomerId, emailVerifiedAt |
| `sessions` | Lucia session storage |
| `email_verification_tokens` | Email verification tokens (24h TTL) |
| `password_reset_tokens` | Password reset tokens (1h TTL) |
| `plans` | Free / Pro / Enterprise with stripePriceId + item limits |
| `subscriptions` | User→Plan binding with Stripe lifecycle |
| `items` | Generic domain entity (name, description, metadata JSONB) |
| `jobs` | Background job tracking (item_processing, email_send) |
| `job_tasks` | Sub-tasks with input/output JSONB |

```bash
pnpm db:push      # Push schema to DB
pnpm db:generate   # Generate migration
pnpm db:migrate    # Run migrations
pnpm db:studio     # Drizzle Studio GUI
```

## Auth

Lucia v3 session-based auth. Cookie name: `sa_session`.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/auth/register` | POST | Register + assign Free plan + send verify email |
| `/api/auth/login` | POST | Login with email/password |
| `/api/auth/logout` | POST | Invalidate session |
| `/api/auth/forgot-password` | POST | Send reset email (no enumeration) |
| `/api/auth/reset-password` | POST | Set new password with token |
| `/api/auth/verify-email` | GET | Verify email via token link |

Auth helpers in `apps/web/lib/auth.ts`:
- `getSession()` — cached per-request session validation
- `requireAuth()` — throws 401 if not authenticated
- `requireAdmin()` — throws 403 if not admin role
- `requirePlan()` — throws 403 if no active subscription

## Billing (Stripe)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/billing/plans` | GET | List all plans |
| `/api/billing/checkout` | POST | Create Stripe Checkout Session |
| `/api/billing/portal` | POST | Create Stripe Customer Portal |
| `/api/billing/webhook` | POST | Handle Stripe events (raw body) |

Webhook events handled:
- `checkout.session.completed` — activate subscription, send confirmation email
- `customer.subscription.updated` — sync status
- `customer.subscription.deleted` — mark canceled
- `invoice.payment_failed` — mark past_due

Default plans (seeded by `init.sh`):

| Plan | Price | Item Limit |
|------|-------|------------|
| Free | $0 | 5 |
| Pro | $29/mo | 50 |
| Enterprise | $99/mo | Unlimited |

## Background Jobs

Worker runs two BullMQ consumers:

- **itemProcessingWorker** — processes items with BaseProcessor pattern (prepare → process → complete/fail, with retry + cancel support)
- **emailWorker** — sends emails via Resend with React Email templates

SSE endpoint `/api/stream` delivers real-time job status updates via Redis pub/sub.

## Admin

Route group `(admin)` with `role === "admin"` check in layout.

- `/admin` — dashboard (total users, active subscriptions, running jobs)
- `/admin/users` — user list with role badges
- `/admin/users/[userId]` — user details + subscriptions
- `/admin/jobs` — job list with status filters

Promote user to admin:
```bash
docker compose exec postgres psql -U saas_app -d saas_app \
  -c "UPDATE accounts SET role='admin' WHERE email='your@email.com';"
```

## VPS Deploy

```bash
# 1. Copy and configure
cp .env.prod.example .env
# Edit .env with real values:
# - DOMAIN, POSTGRES_PASSWORD, REDIS_PASSWORD
# - STRIPE keys + STRIPE_PRICE_ID_PRO + STRIPE_PRICE_ID_ENTERPRISE
# - RESEND_API_KEY, EMAIL_FROM
#
# Optional:
# - BILLING_ENABLED=0 to run the app without Stripe/billing module

# 2. Deploy
./deploy.sh

# Optional: deploy specific branch
DEPLOY_BRANCH=master ./deploy.sh

# If TLS/443 is handled outside Docker (e.g. TrustTunnel, Nginx on host):
USE_CADDY=0 ./deploy.sh
```

Caddy handles SSL automatically via Let's Encrypt. No certbot needed.

`deploy.sh` pulls latest code, starts infra, pushes DB schema, seeds plans, then starts app services.
Production stack: PostgreSQL + Redis + Web + Worker + Caddy. All behind Docker Compose with resource limits and health checks.

## Environment Variables

See `.env.example` (dev) and `.env.prod.example` (production) for all required variables.

### Billing as Optional Module

- Set `BILLING_ENABLED=0` to disable billing/Stripe routes and UI entry points.
- If `BILLING_ENABLED` is not set, billing is enabled only when Stripe is configured.

## Namespace

All internal packages use `@saas-app/*` prefix. Docker containers use `sa-*` prefix. Session cookie: `sa_session`. Database: `saas_app`.
