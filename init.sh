#!/usr/bin/env bash
set -euo pipefail

echo "=== SaaS Template Init ==="

# 1. Copy .env if not exists
if [ ! -f .env ]; then
  cp .env.example .env
  echo "[OK] Created .env from .env.example"
else
  echo "[SKIP] .env already exists"
fi

# 2. Install dependencies
echo "[...] Installing dependencies..."
pnpm install

# 3. Start Docker services
echo "[...] Starting Docker services..."
docker compose up -d postgres redis

# 4. Wait for PostgreSQL
echo "[...] Waiting for PostgreSQL to be ready..."
until docker compose exec postgres pg_isready -U saas_app 2>/dev/null; do
  sleep 2
done
echo "[OK] PostgreSQL is ready"

# 5. Push schema
echo "[...] Pushing database schema..."
pnpm db:push

# 6. Seed plans
echo "[...] Seeding plans..."
docker compose exec postgres psql -U saas_app -d saas_app -c "
  INSERT INTO plans (name, stripe_price_id, price, item_limit)
  VALUES
    ('Free', NULL, 0, 5),
    ('Pro', 'price_pro_placeholder', 29, 50),
    ('Enterprise', 'price_enterprise_placeholder', 99, -1)
  ON CONFLICT (name) DO NOTHING;
"
echo "[OK] Plans seeded"

echo ""
echo "=== Setup Complete ==="
echo "Run 'pnpm dev' to start development servers"
echo ""
echo "To promote a user to admin, run:"
echo "  docker compose exec postgres psql -U saas_app -d saas_app -c \"UPDATE accounts SET role='admin' WHERE email='your@email.com';\""
