# Development Roadmap

## Delivery approach

Build a working vertical slice in each phase. The first milestone should establish the repository, local environment, database and design system. The next milestone should connect real catalogue data to a functioning responsive storefront. Checkout and payments follow only after catalogue and inventory rules are stable.

Do not generate the entire application in a single pass. Claude Code should inspect, plan, implement, test and summarise each milestone before proceeding.

Approved adjustments (26 December 2026) are detailed in `docs/IMPLEMENTATION_PLAN.md`: staff sign-in, audit logging and `InventoryItem` start in Phase 2; minimal store settings in Phase 1; dashboard counts in Phase 3.

## Phase 0 — Repository assessment and project setup

**Tasks**
- Inspect existing repository, package files, Python environment, deployment setup and existing code before modifying anything.
- Confirm whether this is a new project or an existing codebase.
- Establish monorepo structure if appropriate.
- Create frontend/backend development environments.
- Configure environment variables and `.env.example`.
- Add linting, formatting and baseline test tooling appropriate to selected versions.
- Set up Docker Compose for local services if practical.
- Create initial README and document commands.

**Exit criteria**
- Frontend starts locally.
- Backend starts locally.
- PostgreSQL connection works.
- Health endpoint works.
- No secret is committed.
- Baseline checks pass.

## Phase 1 — Foundation, design system and public shell

**Tasks**
- Implement responsive site shell: announcement bar, header, navigation, search entry point, account/cart controls, footer.
- Implement design tokens, typography, button styles, cards, containers, spacing and breakpoints based on the supplied screenshot.
- Build homepage layout using temporary, clearly labelled seed content.
- Build reusable loading, error and empty states.
- Implement mobile navigation and search overlay/drawer.

**Exit criteria**
- Homepage resembles the reference layout and is responsive.
- Visual hierarchy is consistent across pages.
- No horizontal overflow at common mobile widths.
- Components are reusable and accessible.

## Phase 2 — Catalogue and product administration

**Tasks**
- Create category, brand, product, variant and image models.
- Add product condition and structured specifications.
- Add admin API permissions and serializers.
- Implement admin UI for category, brand and product management.
- Implement image upload and ordering.
- Seed representative demo products across phones, laptops and tablets; clearly identify seed data.
- Implement public catalogue APIs.
- Build category, brand and search listing pages.
- Build product detail pages and variant selection.

**Exit criteria**
- Admin can create and publish a product with multiple variants and images.
- Published products appear on the storefront; drafts do not.
- Filters, sorting and pagination work against the database.
- Product detail reflects the selected variant price and availability.

## Phase 3 — Inventory, cart and checkout foundation

**Tasks**
- Implement inventory quantities, low-stock thresholds and inventory movement history.
- Implement cart state in the browser using variant IDs and quantities only.
- Add checkout API with server-side product/price/stock validation.
- Implement customer details and address form.
- Implement configurable delivery methods, zones and fees.
- Create orders and immutable order-item snapshots.
- Implement order reference generation.
- Implement order administration and fulfilment status transitions.

**Exit criteria**
- Cart survives refresh and handles unavailable variants gracefully.
- Backend recalculates totals and rejects stale prices/insufficient stock.
- Order records and snapshots are correct.
- Staff can view and process orders.
- Concurrent checkout cannot create negative stock.

## Phase 4 — Payments and transaction reliability

**Tasks**
- Confirm merchant account and available Paystack channels.
- Implement payment-provider service boundary and Paystack sandbox integration.
- Initiate payment with server-calculated amount/currency and unique order reference.
- Implement signature-verified webhook and server-side verification.
- Implement idempotent payment processing and reconciliation path.
- Implement payment result and order confirmation pages.
- Add transactional notifications for order/payment events.

**Exit criteria**
- Successful, failed, abandoned and duplicate webhook scenarios are tested.
- Payment status is never determined by redirect alone.
- Amount and currency mismatches are rejected and logged safely.
- Order and inventory updates happen exactly once.

## Phase 5 — Customer accounts, content and trust features

**Tasks**
- Implement registration, sign-in, sign-out and password reset.
- Implement customer profile, addresses and own-order history.
- Add configurable About, Contact, FAQ, warranty, delivery, returns and privacy pages.
- Add contact settings and WhatsApp link.
- Implement homepage banner and featured-product content administration.
- Add SEO metadata, sitemap, robots and accurate structured data.

**Exit criteria**
- Customers can access only their own data.
- Staff can edit approved content without code changes.
- SEO metadata is valid and not duplicated.
- Placeholder legal/policy copy is not mistaken for approved final terms.

## Phase 6 — Hardening, reporting and launch preparation

**Tasks**
- Complete security review and permission tests.
- Complete mobile/tablet/desktop regression testing.
- Optimise images and Core Web Vitals.
- Add basic sales and stock reports/CSV export.
- Configure production environment, domain, TLS, backups and monitoring.
- Verify payment webhook in staging.
- Test backup restore and release rollback.
- Populate real product catalogue and business policies only after approval.

**Exit criteria**
- All Must requirements in the PRD pass acceptance tests.
- No critical/high security issues remain open.
- Backup restore has been tested.
- Production payment flow has been approved and tested.
- Business owner signs off delivery, warranty and returns content.

## Suggested implementation order by vertical slice

1. Homepage and design system with mocked catalogue data.
2. Database-backed catalogue and admin product entry.
3. Listing/search/filter and product detail from real API data.
4. Cart and server-validated checkout.
5. Order administration and inventory integrity.
6. Payment initiation, verification and webhooks.
7. Customer accounts and notifications.
8. SEO, analytics, reporting and production hardening.

## Change control

When a new feature is requested:
- Identify whether it is required for MVP, should-have or later scope.
- Record data-model, API, security and UI implications.
- Add or update the relevant document and technical decision record.
- Estimate dependencies before coding.
- Avoid introducing a feature that changes checkout or inventory semantics without updating the tests.

## Definition of done for every milestone

- Implementation matches the relevant PRD and UI specification.
- Backend validation and permission checks exist where applicable.
- Loading, success, empty and error states are handled.
- Unit/integration tests for changed business logic pass.
- Frontend lint/build and backend tests pass.
- No credentials, real personal data or unapproved business policies are included.
- Documentation and environment examples are updated.
- Claude provides a concise summary of changed files, tests run, remaining risks and next milestone; it does not claim tests passed unless it ran them.
