# Runbook Operativo — Mercado

## Local Development (Docker Stack)
1. Start local infrastructure:
   ```bash
   docker compose up -d
   ```
   Services: PostgreSQL 16 (`:5432`), Redis 7 (`:6379`), MinIO (`:9000` / console `:9001`), MailHog (`:1025` / UI `:8025`).
2. Apply migrations and seed demo data:
   ```bash
   pnpm prisma migrate dev
   pnpm prisma db seed
   ```
3. Run the application:
   ```bash
   pnpm dev
   ```

## Backup & Restore
- Backup: `./scripts/db/backup.sh`
- Restore: `./scripts/db/restore.sh ./backups/mercado_YYYYMMDD_HHMMSS.sql.gz`
- Production migration: `./scripts/db/migrate-prod.sh`

## Manual Payment Verification SLA
1. Open **Panel → Pagos Manuales**.
2. Inspect uploaded receipt reference, sender name, amount, and currency conversion rate.
3. Confirm or reject with a clear reason — action is immutably recorded in `audit_logs`.
