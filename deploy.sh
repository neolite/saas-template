#!/usr/bin/env bash
set -euo pipefail

echo "=== Deploy SaaS App ==="

if [ ! -f .env ]; then
  echo "ERROR: .env file not found. Copy .env.prod.example to .env and fill in values."
  exit 1
fi

source .env

required_vars=(DOMAIN POSTGRES_PASSWORD REDIS_PASSWORD)
for var_name in "${required_vars[@]}"; do
  value="${!var_name:-}"
  if [ -z "$value" ] || [[ "$value" =~ CHANGE_ME|yourdomain ]]; then
    echo "ERROR: ${var_name} is missing or still placeholder in .env"
    exit 1
  fi
done

compose() {
  docker compose -f docker-compose.prod.yml "$@"
}

use_caddy="${USE_CADDY:-1}"

# 1. Pull latest (branch can be overridden via DEPLOY_BRANCH in env)
current_branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo master)"
if [ "$current_branch" = "HEAD" ]; then
  current_branch="master"
fi
deploy_branch="${DEPLOY_BRANCH:-$current_branch}"

echo "[...] Pulling latest code from ${deploy_branch}..."
if ! git ls-remote --exit-code --heads origin "$deploy_branch" >/dev/null 2>&1; then
  echo "ERROR: remote branch '${deploy_branch}' does not exist on origin"
  exit 1
fi
git fetch origin "$deploy_branch"
git pull --ff-only origin "$deploy_branch"

# 2. Build application images
echo "[...] Building application images..."
compose build --pull web worker migrate

# 3. Start infra
echo "[...] Starting postgres and redis..."
compose up -d postgres redis

# 4. Wait for PostgreSQL
echo "[...] Waiting for PostgreSQL..."
until compose exec -T postgres pg_isready -U saas_app >/dev/null 2>&1; do
  sleep 2
done

# 5. Push DB schema
echo "[...] Pushing database schema..."
compose run --rm migrate

# 6. Seed plans if needed
echo "[...] Seeding plans..."
pro_price_id="${STRIPE_PRICE_ID_PRO:-price_pro_placeholder}"
enterprise_price_id="${STRIPE_PRICE_ID_ENTERPRISE:-price_enterprise_placeholder}"
compose exec -T postgres psql -U saas_app -d saas_app -c "
  INSERT INTO plans (name, stripe_price_id, price, item_limit)
  VALUES
    ('Free', NULL, 0, 5),
    ('Pro', '${pro_price_id}', 29, 50),
    ('Enterprise', '${enterprise_price_id}', 99, -1)
  ON CONFLICT (name) DO UPDATE
    SET stripe_price_id = EXCLUDED.stripe_price_id,
        price = EXCLUDED.price,
        item_limit = EXCLUDED.item_limit;
"

# 7. Start application
if [ "$use_caddy" = "1" ]; then
  echo "[...] Starting web, worker and caddy..."
  compose --profile caddy up -d web worker caddy
else
  echo "[...] Starting web and worker (USE_CADDY=0)..."
  compose up -d web worker
fi

# 8. Wait for app health
echo "[...] Waiting for web health..."
until compose exec -T web node -e "fetch('http://localhost:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; do
  sleep 2
done

echo ""
echo "=== Deployed ==="
echo "App: https://${DOMAIN}"
if [ "$use_caddy" = "1" ]; then
  echo "Caddy handles SSL automatically via Let's Encrypt"
else
  echo "Caddy disabled (USE_CADDY=0). External TLS/reverse proxy must route to 127.0.0.1:3000"
fi
echo ""
compose ps
