# Implementation Plan

Assessment date: 26 December 2026. Status: **Phase 6 local work done; launch blocked on the items in `ACCEPTANCE.md`**. Section 1 describes the state before the scaffold.

## 1. Repository assessment

- `D:\BTC` was empty. The project package was then copied into it (documents and `references/`). It is not yet a Git repository.
- There is no existing code, so there are no code/document conflicts and no installed project dependencies to reuse.

### Local environment

| Tool | Found | Note |
|---|---|---|
| Node / npm | 22.23.2 / 10.9.8 | Meets Next 16 (>=20.9). Node 22 support ends 30 April 2027. |
| Python | 3.12.7 (Anaconda) | Use a project virtual environment in `backend/.venv`, not the Anaconda base. |
| PostgreSQL | 18.7 installed | Service `postgresql-x64-18` is stopped (manual start). Connection not tested. |
| Docker | Not found | Compose and Dockerfiles cannot be verified on this machine. WSL status unknown. |
| Git | 2.47.0 | |
| Disk (D:) | 38 GB free | Enough. |

### Proposed versions

Registry versions checked on the assessment date. Compatibility is confirmed only when installed and built in 0B.

| Component | Proposal | Reason |
|---|---|---|
| Next.js / React | 16.5.x / 19.3.x | Current releases, App Router, JavaScript. |
| Tailwind CSS / shadcn | 4.3.x / current CLI with `tsx: false` | Tokens live in CSS in Tailwind 4. |
| Node | 24 LTS for CI and production | Supported to April 2028. Local 22 works for development. |
| ESLint | 9.39.x, not 10 | Plugins used by `eslint-config-next` do not yet accept ESLint 10. |
| Django | **5.2 LTS**, not 6.1 | Supported to April 2028 (6.1 ends December 2027); wider third-party support. |
| DRF / psycopg | 3.18.x / 3.3.x | |
| Supporting | django-environ, django-filter, drf-spectacular, argon2-cffi | Env settings, listing filters, OpenAPI, password hashing. |
| Testing | pytest + pytest-django, ruff; Vitest, Playwright | Playwright added when there are journeys to test. |
| Deferred | Redis, Celery, axios | Not needed yet; `fetch` covers API calls. |

## 2. Proposed structure

```text
D:\BTC\
├── frontend/                 Next.js (JavaScript, jsconfig.json)
│   ├── app/                  storefront and /admin routes
│   ├── components/           ui/, layout/, shared states
│   ├── features/             catalog/, cart/, checkout/, account/, admin/
│   └── lib/                  API client, money formatting
├── backend/
│   ├── config/               settings/{base,dev,prod}.py, urls
│   ├── apps/                 core, accounts, content, catalog, inventory, orders,
│   │                         payments, content, auditlog
│   └── requirements/
├── infra/                    docker/ (deployment/ added later)
├── docs/
├── references/
├── .env.example
├── .gitignore
└── docker-compose.yml        unverified until Docker is available
```

`promotions` is not created until discount rules are approved. `carts` is not needed (browser cart).

The project documents stay at the root, where `CLAUDE.md` expects them.

## 3. Gaps and conflicts in the documents

Each has a proposed resolution. Approving the plan approves these unless noted.

| # | Issue | Proposed resolution |
|---|---|---|
| 1 | Phase 2 needs admin screens, but sign-in is in Phase 5. | Custom user model in 0B; staff sign-in, CSRF and role groups at the start of Phase 2. Customer accounts stay in Phase 5. |
| 2 | Phase 2 shows and filters availability, but inventory is Phase 3. | Create `InventoryItem` in Phase 2. Movements and reservations stay in Phase 3. |
| 3 | Audit logging (FR-15, Must) is in no phase. | Start `auditlog` in Phase 2 and extend it each phase. |
| 4 | Phase 1 shell needs editable announcement and contacts; content admin is Phase 5. | Minimal `StoreSetting` model and public settings endpoint in Phase 1, edited through Django admin (superuser only) until Phase 5. |
| 5 | Phase 1 uses mock products, but prices must not be hard-coded in components. | A labelled fixture module shaped like the API response, read through the data layer; removed in Phase 2. |
| 6 | The API has no cart quote or public delivery-options endpoint, yet the cart stores only IDs and quantities and totals must be shown before ordering. | Add `POST /checkout/quote/` (current prices, availability, delivery fee, totals) and `GET /delivery/options/`. |
| 7 | Nothing stops a double-submitted checkout creating two orders. | Require an idempotency key on `POST /checkout/`. |
| 8 | Admin API lacks variants, delivery methods/zones and staff/roles. | Add them to the API contract in the phase that builds each. |
| 9 | Condition is described per product (PRD) and per variant (data model). | Per variant. Listings use the lowest-priced active, matching variant. |
| 10 | `refunded` is both an order status and a payment status. | Payment status owns refunds; an order is `cancelled`. Needs a data-model update. |
| 11 | The reference shows star ratings, wishlist hearts, "Best Sellers" and warranty/returns claims. | Omit ratings and hearts. Use "Featured" until the owner curates best sellers. Trust items show as pending owner approval in development and are hidden in production until approved. |
| 12 | The reference shows extra categories and a three-column mobile product row. | Phones, Laptops, Tablets only. Two columns on phones, per the UI specification. |
| 13 | Phase 1 navigation links to pages built later. | Simple "coming soon" pages, so there are no dead links. |
| 14 | The PRD requires a dashboard (orders, paid revenue, pending orders, low stock) but no phase builds it. | Order and stock counts in Phase 3; paid revenue in Phase 4. |

## 4. Open decisions

| Decision | Recommendation and trade-off | Blocks |
|---|---|---|
| ~~Image storage (TDR-017)~~ **Decided** | Cloudflare R2 through a storage adapter, local disk in development; hosting on a Hostinger VPS (TDR-020). | Nothing. R2 account and credentials needed before production. |
| ~~Stock strategy~~ **Decided** (TDR-041) | Reserve at order creation with a configurable expiry, 30 minutes to start, using row locks and a database constraint. Release expired holds during checkout and by a scheduled command. If payment arrives after expiry and stock is gone, flag for staff review/refund. | Nothing. Built in Phase 3. |
| ~~Customer email at checkout~~ **Decided** (TDR-042) | Required. | Nothing. |
| ~~Guest order access~~ **Built** (TDR-043, TDR-051) | Signed, expiring token in the order link; the reference alone never grants access. | Nothing. |
| Paystack | Test key supplied; payments built (TDR-048). Open: confirm webhook signing with a real delivery (TDR-049), approve channels and live keys (TDR-050). | Launch |
| Email provider (TDR-053) | Console output in development; nothing is sent in production until one is chosen. | Launch, and password reset in Phase 5 |
| Delivery zones and fees, pickup, cash on delivery | Configurable and off until approved; labelled demo zones in development. | Launch |
| Name, logo, contacts, warranty, returns, privacy | Editable placeholders marked "pending owner input". | Launch |

Also confirm before launch whether the business must register under Ghana's Data Protection Act, 2012 (Act 843). This is for the owner or a legal adviser.

## 5. Phases

Each phase ends with tests, lint and build, a completion report, and a stop for review.

### 0A — Assessment and plan (this document)
Accepted when the owner approves the plan.

### 0B — Scaffold
Tasks: `git init` and `.gitignore`; Django project with custom user model and `GET /api/v1/health/` (checks the database); Next.js app; same-origin `/api` proxy (handle Next's trailing-slash redirect against Django's trailing-slash URLs); `.env.example`; ESLint, ruff, pytest, Vitest; Compose file; README commands.

Accept: both apps start; health endpoint reports the database is connected; migrations apply; tests, lint and build pass; no secrets committed. Compose stays marked unverified without Docker.

Owner action first: start PostgreSQL and create a development role with `CREATEDB` (needed for test databases). Put its password in a local `.env`, not in chat.

### 1 — Design system and public shell
Tasks: tokens, typography, header, mobile drawer, search overlay, footer, hero, trust strip, category shortcuts and tiles, product cards, loading/empty/error states, store settings.

Accept: matches the reference's layout language; no horizontal overflow at 320, 375, 430, 768, 1024, 1440 px; keyboard and focus work in navigation.

### 2 — Catalogue and product administration
Tasks: staff sign-in and roles; category, brand, product, variant, image and inventory-item models; audit log; admin screens; image upload with type, size and content checks; staff login rate limiting; labelled demo data; public catalogue APIs; listing, search, filter and product pages.

Accept: staff publish a product with variants and images; drafts are hidden; filters, sort and pagination run in the database and show in the URL; role tests pass.

### 3 — Inventory, cart, checkout, orders
Tasks: movements and reservations; browser cart (IDs and quantities); quote and checkout APIs; delivery configuration; checkout rate limiting; dashboard counts; order snapshots and opaque references; staff order screens and transitions.

Accept: server recalculates totals; insufficient stock is rejected; a PostgreSQL concurrency test proves no overselling; repeat submission creates one order.

### 4 — Payments
Gate: merchant test keys available and official docs reviewed.
Tasks: provider adapter, initialisation, signed webhook, verification, reconciliation command, result pages, notifications, paid revenue on the dashboard.

Accept: success, failure, abandonment, bad signature, amount/currency mismatch, late payment and duplicate webhook tests pass; a redirect alone never marks an order paid.

### 5 — Customer accounts, content, SEO
Tasks: registration, sign-in/out and password reset with throttling; profile and addresses; own-order history; About, Contact, FAQ, Delivery, Warranty, Returns and Privacy pages; contact settings and WhatsApp link; banner and featured-product admin; metadata, sitemap, robots and structured data.

Accept: customers reach only their own data; staff edit content without code; sitemap and metadata valid.

### 6 — Hardening and launch
Tasks: security and permission review; responsive regression; Core Web Vitals; sales and stock reports with CSV export; staging and production configuration; backups and monitoring; staging webhook check; restore and rollback tests; real catalogue and policies after approval.

Accept: all Must requirements pass the testing plan; dependency and security review done; backup restore and rollback tested; owner signs off content and payments. No production deployment before this gate.
