#!/usr/bin/env bash
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL must be set}"
pnpm prisma migrate reset --force
pnpm prisma db seed
