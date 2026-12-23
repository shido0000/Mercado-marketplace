# Architecture Decisions (ADR) — Mercado

## ADR-001: Self-Managed PostgreSQL 16 + Prisma (No Supabase / Firebase)
- **Decision**: Model all relational commerce, escrow, audit logs, and inventory locks in PostgreSQL 16 via `prisma/schema.prisma`, Prisma Migrate, and shell backup/restore scripts under `scripts/db/`.
- **Rationale**: Multi-vendor order splitting requires `SELECT FOR UPDATE` stock reservations and ACID transactions across `orders`, `seller_orders`, `payments`, `commissions`, and `inventory_movements`.

## ADR-002: Offline-First PWA with Low Data Budget for Cuba
- **Decision**: Use `vite-plugin-pwa` (Workbox) in this Vite runtime and `@serwist/next` for the Next.js App Router target instead of the unmaintained legacy `next-pwa` package. Cache catalog, cart, and previously loaded orders locally with an idempotent offline sync queue upon reconnect.
- **Target Budget**: Initial route payload under 200 KB gzipped, responsive images, skeleton placeholders for 3G networks, and instant optimistic cart feedback.

## ADR-003: Escrow & Manual Payment Verification
- **Decision**: Support Stripe, PayPal, manual bank transfer (with uploaded receipt), Zelle (with receipt), and Cash on Delivery (COD). Manual receipts create `payments` in `pending_review`; Support/Admin approve or reject with mandatory notes logged immutably in `audit_logs`. Escrow holds seller payouts until buyer delivery confirmation or 7 days post-delivery auto-release.

## ADR-004: Multi-Country, Multi-Language & Multi-Currency from Day 1
- **Decision**: Store `country_configs` and `exchange_rates` in the database. Prices carry explicit ISO currency codes (`USD`, `CUP`, `EUR`) with optional dual display (e.g., USD + CUP) tailored to Cuban buyers and diaspora senders.

## ADR-005: Security Baseline
- **Decision**: Hash passwords with `scrypt` (Argon2id in Docker/Linux production), enforce sliding-window rate limiting on `/auth/login` (10 failed attempts / 5 min → HTTP 429 + `audit_logs`), validate every request edge with Zod, sanitize external links/payment leaks inside buyer-seller chat with regex guardrails, and emit strict security headers.
