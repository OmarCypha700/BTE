# Testing and Acceptance Plan

## 1. Testing strategy

Test business rules at the backend first, then validate complete customer and staff journeys in the browser. Payment and inventory logic require stronger tests than purely presentational components.

### Backend
- Model and constraint tests.
- Serializer and validation tests.
- Permission and ownership tests.
- API integration tests.
- Transaction/concurrency tests for stock and checkout.
- Payment provider adapter tests with mocked provider responses.
- Webhook signature and idempotency tests.

### Frontend
- Component tests for cart, forms, filters and critical interaction states where useful.
- End-to-end tests for browsing, checkout and admin workflows.
- Responsive layout checks at mobile, tablet and desktop widths.
- Accessibility checks for keyboard access, labels, focus and contrast.

### Deployment
- Staging smoke tests.
- Production configuration checks.
- Backup/restore test.
- Payment sandbox-to-production release checklist.

## 2. Critical user journeys

### Journey A — Discover a product
1. Visitor opens homepage on mobile.
2. Visitor selects Phones, Laptops or Tablets.
3. Visitor filters by brand/price/condition or searches by model.
4. Visitor opens a product.
5. Visitor views images, specifications, price, condition and availability.

Expected: only published products are public; filters are reflected in the URL; unavailable products cannot be purchased.

### Journey B — Guest checkout
1. Visitor adds one or more variants to cart.
2. Visitor refreshes the page; cart remains available.
3. Visitor updates quantity or removes an item.
4. Visitor proceeds to checkout.
5. Backend validates product state, variant, price, stock and delivery configuration.
6. Visitor confirms details and starts payment.
7. Visitor sees pending/success/failure state based on authoritative backend status.

Expected: browser-provided prices/totals are ignored; final total is recalculated server-side; insufficient stock blocks checkout with a useful message.

### Journey C — Payment verification
1. Backend creates an order and payment attempt.
2. Provider returns a transaction reference/checkout URL.
3. Customer completes or abandons payment.
4. Provider webhook arrives.
5. Backend verifies signature and transaction details.
6. Duplicate webhook arrives.

Expected: one payment/order outcome is applied; amount/currency mismatch is rejected; redirect without verified payment does not mark the order paid; duplicate event does not decrement stock twice.

### Journey D — Staff product management
1. Catalogue manager signs in.
2. Adds or edits category/brand/product.
3. Adds images and product specifications.
4. Adds one or more variants and SKUs.
5. Sets price, condition and stock.
6. Publishes the product.
7. Public storefront displays the new product accurately.

Expected: unauthorised staff cannot perform forbidden actions; unpublished product is hidden; SKU uniqueness is enforced; invalid price/stock values are rejected.

### Journey E — Staff order fulfilment
1. Staff opens the order queue.
2. Filters to pending/confirmed orders.
3. Opens order detail.
4. Reviews customer and payment status.
5. Moves order through an allowed fulfilment transition.
6. Adds a reason where required.

Expected: illegal transitions are rejected; order and payment status remain separate; changes are audited.

### Journey F — Customer privacy
1. Customer A signs in and views their order history.
2. Customer A attempts to request Customer B's order identifier.
3. Customer A attempts to edit Customer B's address/profile.

Expected: all cross-account access is denied regardless of frontend route manipulation.

## 3. Mandatory backend tests

- Price is always sourced from the database during checkout.
- A variant cannot be purchased when inactive or attached to an unpublished product.
- Quantity must be a positive integer within business limits.
- Stock never becomes negative under concurrent checkout.
- Database transaction rollback leaves no partial order/payment/inventory state.
- Order line snapshot remains unchanged after the product name, price or specifications are edited.
- GHS currency is consistent across order, payment and provider verification.
- Duplicate provider event/reference is idempotent.
- Incorrect webhook signature is rejected.
- Correct signature with wrong amount/currency/order reference does not mark payment successful.
- A customer cannot access another customer's profile, addresses or orders.
- Staff role permissions are enforced at API level.
- Manual payment confirmation, if enabled, requires permission, reason and audit record.
- Product slug and SKU uniqueness are enforced.
- Product and variant archival does not break historical orders.

## 4. Frontend tests and visual QA

- Homepage layout at 375 px, 430 px, 768 px, 1024 px and 1440 px.
- Category listing with no filters, multiple filters, no results and API failure.
- Product page with one variant, multiple variants, out-of-stock and missing optional imagery.
- Cart empty state, populated state, quantity changes, removed item and stale item.
- Checkout invalid fields, API error, out-of-stock response and payment handoff.
- Mobile navigation open/close and focus handling.
- Search open/close, clear query, no results and network error.
- Admin tables at narrow widths.
- Keyboard-only completion of primary shopping flow.
- Reduced-motion preference respected.

## 5. Security test checklist

- CSRF protection for session-authenticated unsafe requests.
- Secure, HttpOnly and appropriate SameSite cookie settings in production.
- No wildcard credentialed CORS.
- Login/password reset throttling.
- Strong password reset token flow and session invalidation after password change.
- Admin permissions tested for each critical operation.
- File upload content, size and extension validation.
- No secrets in Git history, build output or frontend bundles.
- No payment secrets or card data in logs.
- Webhook signature verification and idempotency.
- SQL injection and unsafe query construction review.
- XSS review for product descriptions and user-generated content.
- Security headers and HTTPS configuration.
- Dependency audit before production release.

## 6. Performance and SEO checks

- Product images use appropriate dimensions, compression and modern formats where supported.
- Listing pages are paginated and do not load the whole catalogue.
- Avoid unnecessary client-side rendering for static/read-heavy content.
- Avoid layout shifts from images without dimensions/aspect ratios.
- Product/category titles and descriptions are unique and meaningful.
- Canonical URLs and sitemap are correct.
- Structured product data matches actual visible price, currency and availability.
- No private customer/order pages are indexed.

## 7. Release acceptance checklist

### Business readiness
- [ ] Real business name, logo and approved brand assets added.
- [ ] Contact details verified.
- [ ] Product information, conditions, images, prices and stock reviewed.
- [ ] Warranty and returns policies approved.
- [ ] Delivery zones, fees and time estimates approved.
- [ ] Payment channels and merchant account verified.
- [ ] Support/order-processing staff trained.

### Technical readiness
- [ ] Production secrets configured outside source control.
- [ ] `DEBUG=False` and production security settings checked.
- [ ] HTTPS and domain routing work.
- [ ] Migrations completed successfully.
- [ ] Admin bootstrap procedure secured.
- [ ] Payment sandbox scenarios pass.
- [ ] Live webhook endpoint verified using provider test tools and then approved for activation.
- [ ] Backups enabled and restore tested.
- [ ] Error monitoring and log access configured.
- [ ] Health checks and rollback procedure documented.
- [ ] Mobile/desktop smoke tests pass.

Do not launch with unresolved critical payment, inventory, access-control, privacy or backup defects.
