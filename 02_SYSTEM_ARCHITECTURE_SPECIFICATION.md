# System Architecture Specification

## 1. Architecture overview

Build a modular, single-enterprise e-commerce application with a separate Next.js storefront/admin frontend and Django REST API backend. PostgreSQL is the primary source of truth for products, variants, inventory, customers, orders and payments.

The frontend must not own business-critical rules. Price calculations, discount validation, stock control, order creation, payment verification, permissions and fulfilment transitions belong in the backend.

### Logical architecture

```text
Customer browser                         Store staff browser
       |                                         |
       +---------------- HTTPS -----------------+
                         |
                 Reverse proxy / CDN
                         |
            +------------+-------------+
            |                          |
     Next.js application          /api/* routing
     Storefront + Admin                  |
            |                     Django REST API
            |                          |
            +------ server calls ------+
                                       |
                                PostgreSQL database
                                       |
             +-------------------------+----------------------+
             |                         |                      |
        Paystack API             Media storage          Email provider
        + webhooks                (Cloudflare R2)       (transactional)
```

The production reverse proxy should route public website requests to Next.js and `/api/*` requests to Django where possible. This reduces cross-origin cookie and CSRF complexity. If separate subdomains are chosen, document the exact CORS, cookie-domain, SameSite and CSRF trusted-origin configuration before implementation.

## 2. Recommended technology stack

### Frontend
- Next.js App Router using JavaScript, not TypeScript.
- React.
- Tailwind CSS.
- shadcn/ui components where useful, customised to match the design specification.
- lucide-react icons.
- Axios or a small typed-by-convention API client (plain JavaScript) for browser-side API calls.
- React Hook Form and Zod for client-side form ergonomics; repeat all validation on the backend.
- Use Next.js server components for read-heavy public pages where suitable. Use client components only where interaction/state is required.

### Backend
- Python and Django.
- Django REST Framework.
- PostgreSQL.
- Django session authentication with secure HttpOnly session cookies and CSRF protection for browser sessions.
- Django permissions and explicit role checks for administration.
- Django migrations for all schema changes.

### Integrations
- Paystack as the proposed first online payment provider, behind an internal payment-provider service interface.
- Cloudflare R2 (S3-compatible) for product media, behind a storage adapter (TDR-017).
- Transactional email provider selected before launch. Keep provider-specific code behind a notification service.
- WhatsApp support link using a configurable number. Automated WhatsApp messaging is not part of MVP unless an approved provider and consent process are selected.

### Operations
- Docker and Docker Compose for reproducible local development.
- VPS deployment with Coolify or equivalent.
- Cloudflare or another DNS/CDN/WAF provider if available.
- PostgreSQL automated backups, error monitoring and structured application logs.

Do not blindly install every package. Inspect current project files and choose compatible, actively maintained versions at implementation time.

## 3. Repository structure

Use a monorepo unless the existing repository has a strong reason to remain separate.

```text
project-root/
├── frontend/                 # Next.js app
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── lib/
│   ├── hooks/
│   ├── public/
│   └── ...
├── backend/                  # Django project
│   ├── config/
│   ├── apps/
│   │   ├── accounts/
│   │   ├── catalog/
│   │   ├── inventory/
│   │   ├── carts/            # Only if server-side cart is later selected
│   │   ├── orders/
│   │   ├── payments/
│   │   ├── promotions/
│   │   ├── content/
│   │   └── auditlog/
│   └── ...
├── infra/
│   ├── docker/
│   └── deployment/
├── docs/
├── references/
├── .env.example
├── docker-compose.yml
├── CLAUDE.md
└── README.md
```

Claude may adjust exact app boundaries after inspecting the repository, but keep domain boundaries explicit. Do not create an app for every trivial model.

## 4. Backend domain modules

### accounts
- Customer profile and saved addresses.
- Staff roles/permissions.
- Registration, login, logout and password reset.
- Use Django's custom user model from the beginning if the project is new.

### catalog
- Category, Brand, Product, ProductVariant and ProductImage.
- Product specifications in structured JSON with a documented schema; add explicit searchable fields for the filters actually used.
- Product publication and SEO metadata.

### inventory
- Variant stock quantities, low-stock thresholds and inventory adjustments.
- Inventory movement/audit records.
- Atomic stock checks and changes.

### orders
- Order, OrderItem snapshot, order addresses and fulfilment history.
- Checkout validation and server-side total calculation.
- Explicit allowed status transitions.

### payments
- Payment record, provider references, payment verification and webhook handling.
- Provider-specific adapter/service.
- Idempotency records for provider events.

### promotions (MVP optional/configurable)
- Basic discount/coupon entities only after business rules are approved.

### content
- Homepage banners, featured groups, static page content, store settings and delivery configuration.

### auditlog
- Record actor, action, object type/id, timestamp and safe before/after details for sensitive admin changes.

## 5. Frontend application areas

### Public storefront
- Homepage.
- Category and brand pages.
- Search results.
- Product details.
- Cart.
- Checkout.
- Payment result and order confirmation.
- Sign-in, registration and password recovery.
- Customer profile, addresses and order history.
- About, contact and policy pages.

### Administration
- Dashboard.
- Product and variant manager.
- Category and brand manager.
- Inventory.
- Orders and order detail.
- Homepage/content manager.
- Delivery and store settings.
- Staff accounts and roles.
- Basic reporting.

Protect admin routes in the frontend for user experience, but enforce every permission in Django.

## 6. Key workflows

### 6.1 Browse and search
1. Browser requests category/product data.
2. Django returns only published, customer-visible products.
3. Filtering and sorting are performed server-side for consistent pagination and URL-shareable results.
4. Product media URLs are returned as stored; optimise image sizes and formats through the media provider or Next.js image configuration.

### 6.2 Add to cart
- MVP can use a client-side cart persisted in localStorage.
- Persist only variant identifiers and quantities; do not treat browser-stored prices as authoritative.
- On checkout, send variant IDs and quantities to the backend.
- Backend reloads active variants, prices and available stock and calculates the order total.
- If a server-side cart is later needed across devices, introduce a Cart domain rather than trusting local storage.

### 6.3 Checkout and order creation
1. Client submits cart identifiers/quantities, customer contact information, delivery choice and address.
2. Backend validates request, active product/variant state, quantities, stock, delivery eligibility and current price.
3. Backend calculates subtotal, approved discount, delivery fee and total.
4. Create an order in a pending-payment state and persist immutable order-item snapshots.
5. Initiate payment with the provider using the order reference and server-calculated amount.
6. Save provider transaction reference and return the safe payment initiation response.
7. Customer completes provider checkout.
8. Backend verifies payment through a signed webhook and/or direct provider verification request.
9. On confirmed success, mark payment successful and apply the stock reservation/decrement exactly once.
10. Notify customer and staff. Keep order fulfilment status separate from payment status.

Choose and document a stock strategy before coding checkout. Recommended initial approach: atomically reserve stock for a short configurable period when the pending order is created, release expired reservations, and convert reservations to deductions on verified payment. If this is too complex for the first release, use an atomic stock decrement only after payment confirmation and a robust concurrency check; Claude must explain the trade-offs and prevent overselling. Do not implement a naive read-then-write stock check.

### 6.4 Payment webhook
- Verify the provider signature using the raw request body and secret key according to the provider's current documentation.
- Reject invalid signatures.
- Store provider event/reference and enforce unique idempotency keys.
- Verify transaction status and amount/currency against the local order.
- Ignore or safely process duplicate events.
- Do not trust the redirect/callback query string as proof of payment.
- Keep webhook endpoint CSRF-exempt only where required by the provider, while retaining signature validation.
- Log safe event metadata, not secrets or unnecessary personal data.

### 6.5 Order fulfilment
Suggested initial statuses:
- `pending_payment`
- `confirmed`
- `processing`
- `ready_for_pickup` (only if collection is enabled)
- `dispatched`
- `delivered`
- `cancelled`

Refunds are recorded on payment status only (TDR-033).

Keep payment status separate: `pending`, `successful`, `failed`, `reversed`, `refunded`, `partially_refunded` (only where supported). Restrict transitions and record the actor, timestamp and reason. Do not allow arbitrary status edits from the frontend.

## 7. API conventions

- Prefix endpoints with `/api/v1/`.
- Use plural resource names and consistent HTTP semantics.
- Use pagination for product, order and customer lists.
- Validate payloads with DRF serializers.
- Return useful field-level validation errors in a consistent shape.
- Use `Decimal` for money in Python and decimal fields in PostgreSQL.
- Use UUIDs or opaque IDs for public order references; do not expose sequential internal IDs as customer-facing order references.
- Add rate limiting to login, password reset, checkout and other abuse-prone endpoints.
- Version future breaking API changes rather than silently changing current response contracts.

## 8. Authentication and security

- Prefer Django session authentication with `Secure`, `HttpOnly`, appropriately scoped cookies and CSRF protection.
- In production, route frontend and API through the same origin where practical. If not possible, explicitly configure credentialed CORS, cookie SameSite and CSRF trusted origins; never use wildcard CORS with credentials.
- Use HTTPS only in production and enable secure proxy/header settings correctly.
- Use Django password hashing; never store plaintext passwords.
- Apply least privilege to staff roles and use MFA for administrators where feasible (can be a later enhancement if unavailable at launch).
- Validate file uploads by type, size and safe processing. Do not trust filename or browser MIME type alone.
- Protect against mass assignment by explicitly defining serializer fields.
- Use ORM/query parameterisation; never build SQL from untrusted strings.
- Add login and password-reset throttling, secure password reset tokens and session invalidation on password change.
- Keep secrets in environment variables or a secret manager. Commit only `.env.example` with dummy values.
- Never store card numbers, CVV or raw payment credentials.
- Avoid logging sensitive personal data and payment payloads.
- Add audit trails for manual payment confirmation, refunds, stock adjustment, order cancellation and role changes.

## 9. Data consistency and concurrency

- Wrap checkout/order creation and inventory operations in database transactions.
- Use row-level locking (`select_for_update`) or conditional updates for stock changes as appropriate.
- Enforce database constraints for unique SKU, unique slug where relevant, nonnegative stock and unique provider transaction/event references.
- Make webhook handling idempotent.
- Use immutable order-line snapshots.
- Add indexes for product slug, SKU, category, brand, publication status, price and order lookup fields.
- Use database migrations; do not edit production schema manually.

## 10. Search, SEO and caching

- Use PostgreSQL search capabilities for MVP (full-text search and/or trigram matching) rather than introducing Elasticsearch.
- Keep filter and sort query parameters in the URL.
- Generate metadata for category, brand and product pages.
- Provide sitemap.xml, robots.txt, canonical URLs and appropriate Open Graph metadata.
- Add Product structured data only when required data (price, currency, availability, condition, images and brand) is accurate.
- Cache public catalogue reads carefully. Invalidate affected caches when a product, price, stock status or banner changes. Do not cache personalised account/order data publicly.

## 11. Deployment and environments

### Environments
- Local development.
- Staging/test with payment sandbox keys and non-production data.
- Production with live keys and real customer data.

### Containers/services
- Next.js frontend.
- Django API.
- PostgreSQL.
- Optional Redis/worker only when a background task queue is introduced.

### Production checklist
- HTTPS, domain and reverse proxy.
- Environment-specific settings and secrets.
- Database backup schedule and tested restore.
- Static/media storage configured and protected.
- Django production checks and migrations.
- `DEBUG=False`, allowed hosts and trusted origins set.
- Error monitoring and log retention.
- Health checks for frontend, backend and database connectivity.
- Payment webhook URL configured and tested.
- Admin account bootstrap procedure secure and documented.
- Rollback/release procedure documented.

## 12. Observability and maintenance

- Use structured logs with request IDs/correlation IDs where practical.
- Capture frontend and backend exceptions in an error monitoring service selected by the business.
- Track checkout, payment initiation, payment verification and order status events without capturing sensitive payment data.
- Alert on repeated webhook failures, payment verification errors and backup failures where practical.
- Provide a management command or documented process for reconciling pending payments against the provider.

## 13. Architecture decisions requiring confirmation

- ~~Cloudinary vs S3-compatible image storage.~~ Decided: Cloudflare R2 (TDR-017); hosting on a Hostinger VPS (TDR-020).
- Final email provider.
- Exact payment methods enabled in Paystack account.
- Stock reservation strategy and reservation expiry.
- Whether pickup and cash on delivery are allowed.
- Whether guest checkout orders can later be linked to a registered customer account.
