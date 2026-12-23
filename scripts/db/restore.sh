#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:-}"
if [[ -z "${BACKUP_FILE}" || ! -f "${BACKUP_FILE}" ]]; then
  echo "Usage: ./scripts/db/restore.sh <path-to-backup.sql.gz>"
  exit 1
fi

: "${DATABASE_URL:?DATABASE_URL must be set}"
gunzip -c "${BACKUP_FILE}" | psql "${DATABASE_URL}"
echo "Restore complete from ${BACKUP_FILE}"
