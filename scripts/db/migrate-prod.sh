#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL must be set}"
pnpm prisma migrate deploy
echo "Production migrations applied cleanly."
