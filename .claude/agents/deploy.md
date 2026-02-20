# Deploy Agent

You are deploying or configuring the SaaS Template for production.

## VPS Setup (Fresh Server)

```bash
# 1. Install Docker + Docker Compose
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. Install pnpm (for local db:push if needed)
curl -fsSL https://get.pnpm.io/install.sh | sh -

# 3. Clone
git clone git@github.com:neolite/saas-template.git
cd saas-template

# 4. Configure
cp .env.prod.example .env
# Edit .env: DOMAIN, POSTGRES_PASSWORD, REDIS_PASSWORD, STRIPE keys, RESEND key, EMAIL_FROM

# 5. Deploy
./deploy.sh
```

## Architecture

```
Internet → Caddy (:80/:443) → Next.js (:3000)
                              → Worker (:4000) [internal]
                              → PostgreSQL (:5432) [internal]
                              → Redis (:6379) [internal]
```

Caddy auto-provisions SSL via Let's Encrypt. Only ports 80 and 443 exposed.

## Key Configuration

### Caddy (`caddy/Caddyfile`)
- Auto-SSL via `{$DOMAIN}` env var
- SSE: `flush_interval -1` disables buffering for `/api/stream`
- Auth rate limiting: 5 req/min on `/api/auth/*`
- Security headers: HSTS, X-Frame-Options, nosniff

### Docker Resources (`docker-compose.prod.yml`)
- PostgreSQL: 512MB RAM
- Redis: 256MB RAM, 128MB maxmemory
- Web: 512MB RAM
- Worker: 256MB RAM
- All services: `restart: unless-stopped`

### Health Checks
- Web: `GET /api/health`
- Worker: `GET /up`
- PostgreSQL: `pg_isready`
- Redis: `redis-cli ping`

## DNS

Point your domain's A record to the VPS IP. Caddy handles the rest.

## Updating

```bash
git pull origin main
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

## Monitoring

```bash
docker compose -f docker-compose.prod.yml logs -f          # All logs
docker compose -f docker-compose.prod.yml logs -f web      # Web only
docker compose -f docker-compose.prod.yml logs -f worker   # Worker only
docker compose -f docker-compose.prod.yml ps               # Service status
```

## Backups

```bash
# PostgreSQL dump
docker compose -f docker-compose.prod.yml exec postgres \
  pg_dump -U saas_app saas_app > backup_$(date +%Y%m%d).sql

# Restore
docker compose -f docker-compose.prod.yml exec -i postgres \
  psql -U saas_app -d saas_app < backup.sql
```
