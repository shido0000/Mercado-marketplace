#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILE="${BACKUP_DIR}/mercado_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"
: "${DATABASE_URL:?DATABASE_URL must be set}"

pg_dump "${DATABASE_URL}" --no-owner --no-privileges | gzip > "${FILE}"
echo "Backup created: ${FILE}"
