# Roadmap — Mercado

## MVP (Weeks 1–4)
- Auth with role matrix (`buyer`, `seller`, `courier`, `support`, `moderator`, `admin`, `affiliate`) + rate limiting
- Catalog discovery, categories (`physical` / `service` / `digital`), faceted filters, full-text search
- Persistent multi-vendor cart with guest-to-user merge and server-validated coupons
- Multi-vendor checkout (`1 order → N seller_orders`) with atomic stock reservation
- Payments: Stripe intent, PayPal order, manual transfer with receipt, Zelle with receipt, COD
- Basic Seller & Admin panels, offline-first PWA cache & sync banner, email notifications

## v1 (Weeks 5–8)
- Real-time Buyer-Seller chat with external-link / off-platform payment regex filter
- Verified-purchase reviews with moderation queue & seller replies
- Disputes workflow with evidence upload and resolution actions (refund / release)
- Courier assignments, public tracking (`/track/:code`), delivery proof
- Seller subscription plans, payouts grouping & CSV export, SMS / WhatsApp notifications, 2FA TOTP

## v2 (Weeks 9–12)
- Affiliate dashboard (`?ref=` tracking, clicks, conversions, commissions)
- Featured listings & seller analytics with Recharts
- Full multi-country expansion (CU, US, ES) with country tax & legal configs
- Meilisearch adapter swap behind `SearchService` interface
- Automated escrow release jobs & GDPR export / deletion workflows
