# Data Model and API Contract (Initial Proposal)

This document defines the initial domain model and API conventions. Claude should refine field names and constraints after inspecting the codebase, but must preserve the business rules in the PRD and architecture document.

## 1. Modelling principles

- Use UUIDs or opaque public identifiers where a record is exposed outside the admin interface.
- Use Django's custom user model from the first migration if creating a new Django project.
- Keep product, variant, inventory, order, payment and fulfilment concerns separate.
- Store monetary values using `DecimalField`; do not use float fields for money.
- Store order snapshots so historic purchases do not change when the catalogue is edited.
- Prefer database constraints for uniqueness and basic invariants, in addition to serializer validation.
- Keep product categories manageable through the admin; the first seeded categories are Phones, Laptops and Tablets.

## 2. Core entities

### User
Suggested fields:
- `id` UUID primary key.
- `email` unique where email login is enabled.
- `phone_number` normalised value where required.
- `first_name`, `last_name`.
- Django password and session fields.
- `is_active`, `is_staff`, `is_superuser`.
- Created/updated timestamps.

Use Django Groups/Permissions or a clear role model for staff access. Avoid a single frontend-only `role` flag.

### CustomerProfile
- `user` one-to-one relationship.
- Optional marketing preference/consent fields only when consent wording and retention policy are defined.
- Created/updated timestamps.

### Address
- `user` foreign key.
- Recipient name, phone, address line, area/locality, city/town, region and optional directions/landmark.
- Optional `is_default`.
- Created/updated timestamps.

### Category
- `id` UUID.
- `name`, unique `slug`, optional description and image.
- Optional self-referential parent for future subcategories.
- `is_active`, `sort_order`.

### Brand
- `id` UUID.
- `name`, unique `slug`, optional logo and description.
- `is_active`, `sort_order`.

### Product
- `id` UUID.
- `category` FK.
- `brand` FK, nullable only if business allows unbranded products.
- `name`, `slug`, `model_number`/manufacturer model reference.
- `short_description`, `description`.
- `specifications` JSON object for category-specific display values.
- Explicit filter fields only where needed for reliable filtering (for example `ram_gb`, `storage_gb`, `processor_family`, `screen_size_inches`, `network_type`). Avoid implementing a large collection of unused columns.
- `is_published`, `published_at`, `is_featured`, `is_best_seller` (manually curated until ranking data is real).
- `seo_title`, `seo_description`.
- Created/updated timestamps.

A product is a catalogue family/model. Price, SKU, condition and available stock belong to a variant.

### ProductVariant
- `id` UUID.
- `product` FK.
- `sku` unique, created by the system when the variant is added (for example `PHO-7F3A9C-01`: category, product, variant number) and read-only afterwards. Requests that send one are ignored.
- `variant_name` or readable label.
- `option_values` JSON object (for example `{ "storage": "256GB", "colour": "Black" }`).
- `condition`: `brand_new`, `refurbished`, `used`.
- `price` DecimalField.
- `compare_at_price` optional DecimalField; only display as a discount when greater than actual price and approved.
- Optional variant-specific warranty fields or warranty reference.
- `is_active`.
- Created/updated timestamps.

### ProductImage
- `id` UUID.
- `product` FK and optional `variant` FK if image is variant-specific.
- `image_url`/storage key, `alt_text`, `sort_order`, `is_primary`.
- Created timestamp.

### InventoryItem
- One-to-one with ProductVariant.
- `quantity_on_hand` integer.
- `quantity_reserved` integer if reservation strategy is selected.
- `low_stock_threshold` integer.
- Updated timestamp.

### InventoryMovement
- `id` UUID.
- `variant` FK.
- `movement_type`: initial_stock, restock, sale, reservation, reservation_release, adjustment, return, cancellation (refine as needed).
- `quantity_delta` signed integer or explicit before/after values.
- `reason` text.
- `reference_type` and `reference_id` for associated order/adjustment.
- `actor` nullable FK to User for system-originated events.
- Created timestamp.

### Order
- Internal `id` UUID.
- Unique, non-sequential `public_reference`.
- Optional `customer` FK; nullable for guest checkout.
- Customer name, email and phone snapshot.
- Separate `order_status` and `payment_status`.
- Currency code, initially `GHS`.
- `subtotal`, `discount_total`, `delivery_fee`, `grand_total` as decimals.
- Delivery method snapshot and shipping address snapshot (JSON or dedicated immutable fields).
- Customer instructions/notes, if supported.
- `created_at`, `updated_at`, `paid_at`, `cancelled_at`.

Do not make guest order details publicly accessible by reference alone. Use authenticated access for account orders and a secure signed/opaque access mechanism for guest order lookup if guest tracking is offered.

### OrderItem
- `id` UUID.
- `order` FK.
- Optional FK to Product and ProductVariant for internal traceability; historical snapshot remains the source for order display.
- Product name, brand, SKU, variant label/options, condition, image URL and specification snapshot.
- `unit_price`, `quantity`, `line_total` as decimals/integers.

### Payment
- `id` UUID.
- `order` FK.
- Provider name.
- Unique provider transaction reference where available.
- `amount`, `currency`, `status`.
- Provider channel/type if returned.
- Safe provider response metadata only; never store secrets or card data.
- Initiated/verified timestamps.

### PaymentWebhookEvent
- `id` UUID.
- Provider event ID or idempotency key (unique where provider supports it).
- Event type, provider reference, received timestamp, processed timestamp and processing result.
- Safe payload metadata or a redacted payload representation.
- Unique constraint to prevent duplicate processing.

### DeliveryMethod / DeliveryZone
- Configurable name, active state, optional description, coverage metadata and fee rules.
- Fee rules must be transparent and revalidated by the backend at checkout.
- Avoid assuming a fixed nationwide price or a fixed list of districts.

### StoreSetting / HomepageBanner
- Store identity, logo, support contacts, social links, default currency, announcement text and enabled payment/delivery options.
- Homepage banners with image, headline, copy, CTA label, CTA destination, active dates, active flag and sort order.
- Do not store secret API credentials in ordinary editable settings; keep secrets in environment configuration.

### AuditLog
- Actor, action, object type, object identifier, timestamp, request/correlation ID where available and safe change summary.
- Avoid storing passwords, tokens, payment secrets or unnecessary personal information in audit metadata.

## 3. Relationships at a glance

```text
Category 1 ---- * Product * ---- 1 Brand
Product  1 ---- * ProductVariant 1 ---- 1 InventoryItem
Product  1 ---- * ProductImage
ProductVariant 1 ---- * InventoryMovement
User 1 ---- 1 CustomerProfile
User 1 ---- * Address
User 0..1 ---- * Order
Order 1 ---- * OrderItem
Order 1 ---- * Payment
Payment 1 ---- * PaymentWebhookEvent (by provider reference/event association)
User 1 ---- * AuditLog (actor)
```

## 4. Public API proposal

Base path: `/api/v1/`

| Method | Endpoint | Purpose | Auth |
|---|---|---|---|
| GET | `/storefront/settings/` | `store_name`, `tagline`, `description`, `announcement`, `phone`, `whatsapp_number`, `email`, `address`, `social_links` (`label`, `url`), `approved_claims`, `brand_color` (`#rrggbb` or blank), `logo_url` (or blank). Enabled options follow later | Public, safe fields only |
| GET | `/catalog/categories/` | Active category tree/list | Public |
| GET | `/catalog/brands/` | Active brands | Public |
| GET | `/catalog/products/` | Product listing, filtering, sorting and pagination | Public |
| GET | `/catalog/products/{slug}/` | Published product detail and variants | Public |
| GET | `/catalog/search/?q=` | Search products | Public |
| POST | `/checkout/quote/` | Current prices, availability, delivery fee and totals for variant IDs and quantities; creates nothing | Public with rate limit |
| GET | `/delivery/options/` | Enabled delivery methods, zones and fees | Public |
| POST | `/checkout/` | Validate cart and create pending order/payment attempt. Requires an `Idempotency-Key` header; a repeat returns the original order | Public with rate limit |
| GET | `/orders/{public_reference}/` | Secure order status/detail; requires valid owner/session/access token | Protected |
| GET | `/payments/{reference}/status/` | Safe payment status lookup | Protected |
| POST | `/payments/paystack/webhook/` | Provider webhook receiver | Provider signature validation |
| POST | `/auth/register/` | Create customer account | Public with rate limit |
| POST | `/auth/login/` | Sign in | Public with rate limit + CSRF/session handling |
| POST | `/auth/logout/` | Sign out | Authenticated + CSRF |
| POST | `/auth/password-reset/` | Request password reset | Public with rate limit |
| GET/PATCH | `/account/profile/` | Own customer profile | Customer |
| GET/POST/PATCH/DELETE | `/account/addresses/` | Own addresses | Customer |
| GET | `/account/orders/` | Own order history | Customer |

## 5. Admin API proposal

Use a separate `/api/v1/admin/` namespace or consistently permission-protected resource routes.

| Method | Endpoint | Purpose |
|---|---|---|
| GET/POST | `/admin/products/` | List/create products |
| GET/PATCH/DELETE | `/admin/products/{id}/` | Retrieve/update/archive products |
| POST/DELETE | `/admin/products/{id}/images/` | Add/remove or reorder images |
| GET/POST | `/admin/categories/` | Manage categories |
| GET/POST | `/admin/brands/` | Manage brands |
| GET/PATCH | `/admin/inventory/` | View and adjust stock with reasons |
| GET | `/admin/orders/` | Search/filter orders |
| GET | `/admin/orders/{id}/` | Order detail |
| POST | `/admin/orders/{id}/transition/` | Validated fulfilment transition |
| POST | `/admin/orders/{id}/manual-payment-confirmation/` | Only if manual payments are approved; audited |
| GET | `/admin/reports/sales/` | Sales summary |
| GET | `/admin/reports/inventory/` | Stock report |
| GET/PATCH | `/admin/settings/` | Non-secret store settings |
| GET/POST/PATCH | `/admin/banners/` | Manage homepage banners |

All admin endpoints require backend permission checks. Use archive/deactivate semantics rather than physically deleting records that are referenced by orders.

## 6. Checkout request and response examples

These are illustrative contracts, not provider-specific final payloads.

### Request

```json
{
  "items": [
    { "variant_id": "UUID", "quantity": 1 },
    { "variant_id": "UUID", "quantity": 2 }
  ],
  "customer": {
    "full_name": "Customer Name",
    "email": "customer@example.com",
    "phone_number": "+233XXXXXXXXX"
  },
  "fulfilment": {
    "method_id": "UUID",
    "address": {
      "address_line": "House number and street",
      "area": "Area / locality",
      "city": "Town or city",
      "region": "Region",
      "directions": "Optional directions"
    }
  }
}
```

The backend must reject invalid IDs, inactive variants, unavailable products, invalid quantities, unavailable fulfilment methods and invalid delivery coverage. Do not accept client-supplied unit prices, discounts, delivery fees or total amounts.

### Response

```json
{
  "order_reference": "PUBLIC-OPAQUE-REFERENCE",
  "order_status": "pending_payment",
  "payment_status": "pending",
  "currency": "GHS",
  "subtotal": "0.00",
  "discount_total": "0.00",
  "delivery_fee": "0.00",
  "grand_total": "0.00",
  "payment": {
    "provider": "paystack",
    "authorization_url": "https://provider-checkout-url.example"
  }
}
```

Amounts above are placeholders for contract illustration only. Real responses must contain backend-calculated amounts. Do not hard-code the example URL.

## 7. Payment implementation notes

- Check the current official Paystack documentation at implementation time. Do not rely on old snippets copied from blog posts.
- Confirm supported GHS channels for the merchant account and environment.
- Convert GHS amounts into the provider's required minor unit using decimal-safe arithmetic and verify the expected format against current official docs.
- Generate a unique reference server-side.
- Verify transaction reference, amount, currency, status and local order association before marking paid.
- Validate the provider webhook signature using the exact documented method and raw request body.
- Keep payment event processing idempotent.
- Treat browser redirect as a user-experience signal only; server verification is authoritative.

## 8. Error response convention

Use a predictable structure, for example:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "One or more items are no longer available in the requested quantity.",
    "details": {
      "items": []
    }
  }
}
```

Validation errors may include field-level details. Avoid leaking stack traces or internal exception text in production.

## 9. API and schema versioning

- Keep `/api/v1/` stable for the first production release.
- Document breaking changes and add a new version if necessary.
- Generate or maintain an OpenAPI schema where practical.
- Add integration tests for checkout, payment, order permissions and inventory concurrency before changing their payloads or logic.

## 10. Implemented in Phase 2

Where this section differs from the proposal above, this section describes the code.

### Models

- **Category, Brand:** no parent category or brand logo yet. A category may have one picture (WEBP, 600px, re-encoded on upload); the shop draws an illustration when there is none.
- **ProductVariant:** `colour`, `ram_gb` and `storage_gb` columns replace `option_values`; the label is derived from them.
- **Product:** adds `warranty_info`, `is_demo` and `is_archived`. Specifications are `{group: {label: text}}`.
- **ProductImage:** belongs to a product (no variant link). Stores a re-encoded WEBP and a thumbnail.
- **InventoryItem:** `quantity_on_hand` and `low_stock_threshold`. Reservations and movements are Phase 3.
- **AuditLog:** no request ID yet.

### Public catalogue

- `GET /catalog/categories/`, `/catalog/brands/`: arrays of `{name, slug, description}`; categories also have `image_url` (empty when there is no picture).
- `GET /catalog/products/` (and `/catalog/search/`): `{count, page, pages, facets: {ram, storage}, results}`, 12 per page. An out-of-range page returns 404.
- Parameters: `q`, `category`, `brand`, `condition`, `min_price`, `max_price`, `ram`, `storage`, `in_stock=1`, `deals=1`, `featured=1`, `best_seller=1`, `sort` (`newest`, `price_asc`, `price_desc`, `relevance`). Variant filters must all match the same variant.
- A result is `{slug, name, brand, category, is_sample, price, compare_at_price, condition, availability, variant_cue, image}`. Prices are decimal strings.
- `GET /catalog/products/{slug}/`: details, `variants`, `images` and `related`.
- `availability` is `in_stock`, `low_stock` or `out_of_stock`; quantities are not public.

### Staff sign-in

`GET /auth/csrf/`, `POST /auth/login/` (`email`, `password`; staff only), `POST /auth/logout/`, `GET /auth/me/`. Sign-in is limited to 5 attempts a minute per email and 30 per IP address; `/django-admin/login/` shares the same limits.

### Staff API (under `/admin/`, permission checked per method)

- `categories/`, `brands/` (GET, POST) and `{id}/` (GET, PATCH). Categories also accept multipart with `image` (JPEG, PNG or WEBP, up to 5 MB), accept `remove_image=true`, and return `image_url`. In multipart, send `is_active` explicitly: a missing value means false.
- `products/` (GET with `q`, `archived=1`, `page`; POST); `products/{id}/` (GET, PATCH; DELETE archives).
- `products/{id}/publish/` (POST `{publish}`), `products/{id}/variants/` (POST), `variants/{id}/` (PATCH).
- `products/{id}/images/` (POST multipart `image`, `alt_text`), `images/{id}/` (PATCH, DELETE).
- `inventory/` (GET with `q`, `page`), `inventory/{variant_id}/` (PATCH; `reason` required).

## 11. Implemented in Phase 3

Where this section differs from the proposal above, this section describes the code.

### Models

- **InventoryItem:** adds `quantity_reserved` (never more than `quantity_on_hand`). Availability is on hand minus reserved.
- **InventoryMovement:** `kind`, `on_hand_change`, `reserved_change`, the figures after the change, `order_reference`, actor and reason.
- **DeliveryMethod:** name, `kind` (`delivery`, `pickup`), fee, covered `regions` (empty means all), active and demo flags. There is no separate zone model.
- **Order:** `reference`, `status`, `payment_status`, `stock_state`, contact and address snapshots, delivery snapshot, totals, `idempotency_key`, `reservation_expires_at`. No customer account link yet.
- **OrderItem** (never edited) and **OrderEvent** (status history).
- Statuses: `pending_payment`, `confirmed`, `processing`, `ready_for_pickup`, `dispatched`, `delivered`, `cancelled`.

### Public (no session or cookies)

- `GET /delivery/options/`: `{methods, regions}`. With no active method, checkout is closed.
- `POST /checkout/quote/`: `{items: [{variant_id, quantity}], delivery_method_id?, region?}`. Returns lines (each with the product's `category` slug, and `problem`: `unavailable`, `insufficient_stock`, `over_limit` or null), `subtotal`, `delivery_fee`, `grand_total`, `delivery_problem` and `quote_id`.
- `POST /checkout/` with an `Idempotency-Key` UUID header: `{items, full_name, email, phone, delivery_method_id, address, notes, quote_id}`. Returns `{access_token, order}`; 201 when created, 200 for a repeat. 409 codes: `INSUFFICIENT_STOCK`, `PRICE_CHANGED`, `DELIVERY_UNAVAILABLE`, `KEY_REUSED`, `TOO_MANY_UNPAID`.
- `GET /orders/{reference}/` with an `X-Order-Token` header. A wrong or missing token returns 404.
- Limits: 5 of one item, 20 items an order, 3 unpaid orders a phone number.

### Staff (under `/admin/`)

- `orders/` (GET with `q`, `status`, `payment`, `page`), `orders/{id}/`, `orders/{id}/transition/` (POST `{to, note}`; a note is required to cancel).
- `delivery-methods/` (GET, POST) and `{id}/` (GET, PATCH).
- `dashboard/`: order and stock counts, according to role.
- `inventory/{variant_id}/` now requires `expected_quantity` with `quantity_on_hand`; 409 `STOCK_CHANGED` if it is stale.
- There is no manual payment endpoint. Only a verified payment (Phase 4) confirms an order.

## 12. Implemented in Phase 4

Where this section differs from section 7, this section describes the code.

### Models

- **Payment** (one per attempt): order, `reference` (order reference plus a suffix), `amount`, `currency`, `status` (`pending`, `abandoned`, `failed`, `success`, `mismatch`), `channel`, `issue` (`mismatch`, `duplicate`, `unfulfillable`), note and timestamps. No card or account data.
- **PaymentEvent:** one row per signed webhook body (by SHA-256), with its result.
- **Order** adds `expired`, set when the hold ran out (not when staff cancel).

### Public

- `POST /orders/{reference}/pay/` (`X-Order-Token`): returns `{authorization_url}`. An unfinished attempt is reused. 409 `PAYMENTS_UNAVAILABLE` or `ORDER_NOT_PAYABLE`; 502 `PAYMENT_PROVIDER_ERROR`.
- `POST /orders/{reference}/check-payment/` (`X-Order-Token`): verifies the latest attempts with Paystack and returns `{order, checked}`.
- `POST /payments/paystack/webhook/`: signature required (401 otherwise). 200 when handled or ignored; 503 if Paystack cannot be asked, so the delivery can be retried.
- `GET /orders/{reference}/` adds `can_pay`; `GET /delivery/options/` adds `online_payment`.

### Rules

- An order becomes paid only after `GET /transaction/verify/{reference}` reports `success` with the same reference, GHS, the exact amount in pesewas and the matching test/live mode. The redirect and the webhook body are never proof.
- Payment after the hold expired: confirmed if stock remains; otherwise the order stays cancelled, recorded as paid, with a refund owed. A staff-cancelled order is never revived.
- A second successful payment for one order is flagged for refund.

### Staff

- Order detail adds `payments`; `needs_refund` covers late and double payments.
- `orders/?attention=1` lists orders with a mismatched or double payment, or paid and then cancelled.
- `dashboard/` adds `payments_to_check` (the number of those orders, for order staff) and `paid_revenue` (`orders.view_revenue`, Store administrator): paid orders that are not cancelled.
- Refunds are made in the Paystack dashboard. The store does not record them yet.

## 13. Implemented in Phase 5

### Models

- **Address:** user, label, name, phone, address fields, `is_default` (at most one per user; 10 addresses at most).
- **Order** adds `customer`, set only when a signed-in customer places it.
- **ContentPage:** `slug` (`about`, `faqs`, `delivery`, `warranty`, `returns`, `privacy`), title, `sections` (`heading`, `text`), `is_approved`.
- **HomepageBanner:** headline, copy, button label and internal path, optional picture with description, start and end, active flag, order.
- The customer's name is stored in the user's `first_name`.

### Sign-in and account (session cookie; unsafe requests need `X-CSRFToken`)

- `GET /auth/session/`: `{user, password_reset}`; `user` is null when signed out.
- `POST /auth/register/` `{full_name, email, password}`; 409 `ACCOUNT_EXISTS`.
- `POST /auth/login/` now accepts customers. Staff screens check `is_staff`.
- `POST /auth/password-reset/` `{email}`: always 204; 409 `RESET_UNAVAILABLE` without email. `POST /auth/password-reset/confirm/` `{uid, token, password}`; 400 `RESET_LINK_INVALID`. Links last one hour and work once; staff accounts get none.
- `POST /auth/password/` `{current_password, password}`: ends other sessions.
- `GET/PATCH /account/profile/` (`full_name`, `phone`).
- `/account/addresses/` (GET, POST), `{id}/` (GET, PATCH, DELETE). Another user's address is 404.
- `GET /account/orders/`: own orders, each with a fresh `access_token` for the order page.
- `POST /checkout/` also reads the session, linking the order to a signed-in customer.

### Storefront content

- Public: `GET /storefront/pages/` and `pages/{slug}/` (approved only), `GET /storefront/banners/` (active and in date), `GET /catalog/sitemap/`.
- Staff: `/admin/store-settings/` (GET, PATCH), `/admin/pages/` and `{slug}/` (PUT), `/admin/banners/` and `{id}/`. Store administrator only; every change is audited.
- Branding: `brand_color` is set through the store settings PATCH and must reach 4.5:1 contrast with white. `/admin/store-logo/` takes PUT (multipart `image`; JPEG, PNG or WEBP, 5 MB) and DELETE.

## 14. Implemented in Phase 6

No model changes. Staff only; `start` and `end` are dates, default the last 30 days, at most a year.

- `GET /admin/reports/sales/` (`orders.view_revenue`): `totals`, `unpaid`, `refund_due`, `by_day` (days with sales), `by_item` (top 50), `series` with `bucket` (every day up to 45 days, then weeks counted back from the end up to 186 days, then months), and `previous` (revenue and percentage `change` for the period of the same length before; `change` is null when that revenue is zero).
- `GET /admin/reports/sales/export/`: `?file=csv` (default: one row per paid order; `&detail=items` for items sold), `xlsx` (Summary, By day, Orders, Items sold) or `pdf` (totals, chart, revenue table, top items). Amounts in the files are labelled GHS. No customer details.
- `GET /admin/reports/stock/` (`inventory.view_inventoryitem`): `totals`, `attention` (low or out).
- `GET /admin/reports/stock/export/`: all stock as `?file=csv` (default), `xlsx` or `pdf`.
- `GET /admin/dashboard/?days=7|30|90` also returns, by permission: `sales` (revenue, orders, series, previous, top five items), `recent_orders` (six) and `low_items` (six, fewest first), with the counts already listed.
