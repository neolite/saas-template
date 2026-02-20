#!/usr/bin/env bash
set -euo pipefail

echo "=== Deploy SaaS App ==="

if [ ! -f .env ]; then
  echo "ERROR: .env file not found. Copy .env.prod.example to .env and fill in values."
  exit 1
fi

source .env

# 1. Pull latest
echo "[...] Pulling latest code..."
git pull origin main

# 2. Build and start
echo "[...] Building and starting services..."
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d

# 3. Wait for PostgreSQL
echo "[...] Waiting for PostgreSQL..."
until docker compose -f docker-compose.prod.yml exec postgres pg_isready -U saas_app 2>/dev/null; do
  sleep 2
done

# 4. Seed plans if needed
echo "[...] Seeding plans..."
docker compose -f docker-compose.prod.yml exec postgres psql -U saas_app -d saas_app -c "
  INSERT INTO plans (name, stripe_price_id, price, item_limit)
  VALUES
    ('Free', NULL, 0, 5),
    ('Pro', 'price_pro_placeholder', 29, 50),
    ('Enterprise', 'price_enterprise_placeholder', 99, -1)
  ON CONFLICT (name) DO NOTHING;
"

echo ""
echo "=== Deployed ==="
echo "App: https://${DOMAIN}"
echo "Caddy handles SSL automatically via Let's Encrypt"
