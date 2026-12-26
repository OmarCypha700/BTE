# Product Requirements Document (PRD)

## 1. Product summary

Build a responsive, customer-facing e-commerce website and secure administration system for a Ghanaian trading enterprise selling smartphones, laptops and tablets. Customers must be able to discover products, compare relevant specifications, place orders and pay through approved payment methods. Store staff must be able to manage the catalogue, stock, orders, promotions and essential website content without developer assistance.

The experience should combine the strong retail/product-discovery structure of a large electronics retailer with the clean, premium presentation of a modern direct-to-consumer store. The supplied image `references/storefront-design-reference.png` is the primary visual reference.

## 2. Product vision

Provide a trustworthy, convenient online channel through which customers in Ghana can explore genuine digital devices, understand their specifications and prices, and place orders using a simple mobile-first shopping experience.

## 3. Goals and measurable outcomes

### Business goals
- Establish a credible online storefront for the trading enterprise.
- Convert catalogue visits into completed orders.
- Make product, price and stock updates manageable by authorised staff.
- Reduce manual order-taking and improve order visibility.
- Support future growth in categories, products, delivery areas and payment providers without a complete rebuild.

### Product success indicators
Instrument these from launch; do not fabricate targets before baseline data exists:
- Product-page visits and add-to-cart rate.
- Checkout-start and checkout-completion rates.
- Payment success and failure rates.
- Orders by status, product, category and date range.
- Revenue from successfully paid orders (and separately reported unpaid/manual orders).
- Stock accuracy, low-stock incidents and cancelled orders caused by stock unavailability.
- Mobile performance and checkout error rate.

## 4. Target users and roles

### 4.1 Shopper / guest customer
- Browses and searches without creating an account.
- Views product information, price, condition, availability and warranty information.
- Adds products to a cart and checks out as a guest.
- Receives an order reference and relevant order updates.

### 4.2 Registered customer
- Has all guest capabilities.
- Can sign in, manage basic profile details and view their order history.
- Can maintain saved delivery details and a wishlist if included in the agreed release.

### 4.3 Store administrator
- Has full access to store configuration, users, products, inventory, orders, promotions and reports.

### 4.4 Store staff / order manager
- Can view and process orders and update fulfilment status according to assigned permissions.
- Must not automatically receive unrestricted access to users, security settings or payment configuration.

### 4.5 Catalogue manager
- Can create and edit products, images, specifications, variants and stock quantities.
- Can publish or unpublish products, subject to permissions.

Use role-based permissions. Do not rely on hiding buttons in the frontend as the only access control; enforce permissions in the backend.

## 5. Scope

### 5.1 MVP — required for initial launch

**Storefront and discovery**
- Responsive homepage following the supplied visual reference.
- Main navigation with Shop, Phones, Laptops, Tablets, Brands, Deals and Support (final labels configurable).
- Product category pages for phones, laptops and tablets.
- Brand browsing and brand landing/listing pages.
- Product listing pages with pagination or progressive loading.
- Search by product name, model, brand and SKU where appropriate.
- Filters for category, brand, price range, condition and availability; add category-specific filters where product data supports them.
- Sort by relevance, newest, price ascending and price descending.
- Product detail page with images, description, structured specifications, selected variant, price, stock status, condition, warranty information and delivery/collection guidance.
- Similar or related products where suitable data exists.
- Clear loading, empty, unavailable and error states.

**Cart and checkout**
- Add, remove and change quantities in a cart.
- Persist the cart across page refreshes on the same browser.
- Revalidate product availability, price and quantity on the server at checkout; never trust prices sent by the browser.
- Guest checkout.
- Customer details: full name, phone number, email where required, and delivery address/instructions.
- Delivery/collection choice only if enabled by store configuration.
- Delivery fee and total shown before order submission.
- Payment initiation through the approved payment integration (Paystack is the proposed first provider).
- Clear pending, successful, failed and cancelled payment states.
- Order confirmation page with order reference and next steps.
- Do not mark an order paid based only on a browser redirect; confirm payment through a verified server-side provider response/webhook.

**Customer account**
- Registration, sign-in, sign-out and password reset.
- Profile and saved addresses (minimum viable fields).
- View own orders and order details.
- Access control: customers can only access their own records.

**Administration**
- Secure admin sign-in and role-based access.
- Dashboard summary: orders, paid revenue, pending orders and low-stock products.
- Product CRUD with category, brand, images, description, condition, specifications, publication state and SEO fields.
- Variant/SKU management for attributes such as storage, RAM or colour where relevant.
- Inventory quantity management and low-stock threshold.
- Order list, filters, order detail and controlled status updates.
- Payment status and provider reference visibility, without exposing sensitive provider secrets.
- Manage categories and brands.
- Manage basic promotional banners and featured sections.
- Manage coupons or discount codes only if the business confirms the rules before implementation; otherwise defer.
- Manage delivery methods, zones and fees as configuration rather than hard-coded frontend constants.
- Basic sales and inventory reports with CSV export where practical.
- Audit trail for important administrative changes.

**Trust, support and content**
- Configurable WhatsApp, phone and email contact details.
- Configurable business identity and social links.
- Pages for About, Contact, FAQs, Delivery, Warranty, Returns and Privacy.
- Policy content must be provided or approved by the business. Use draft placeholders until then.
- Trust indicators for genuine products, warranty, delivery and secure checkout, but only publish claims the business can substantiate.

### 5.2 Should-have after core checkout is stable
- Wishlist for registered users.
- Product comparison for compatible product types.
- Verified-purchaser product reviews and moderation.
- Coupon campaigns and scheduled promotions.
- Automated email notifications and optional WhatsApp notifications.
- Abandoned-cart reminders, subject to consent and privacy requirements.
- More detailed analytics and product performance reports.

### 5.3 Explicitly out of scope for the first release
- Multi-vendor marketplace, vendor onboarding or vendor commissions.
- Multi-tenant or multi-store infrastructure.
- Native Android/iOS applications.
- POS, accounting, ERP or external stock-system integration.
- Installment lending, buy-now-pay-later or credit scoring.
- Product sourcing/quotation workflows that are not part of standard checkout.
- Complex loyalty points or referral systems.
- Live chat platform; use configurable contact channels initially.
- AI product recommendations or chatbot shopping assistant.
- International currencies and cross-border fulfilment.

## 6. Core business rules

1. **Currency:** Store and transact in Ghana cedis (GHS). Display as `GH₵` with a consistent locale/number format. Store monetary values as decimal amounts in the database, never floating-point values.
2. **Prices:** The backend is the authority for product and variant prices. Recalculate all order totals server-side.
3. **Stock:** Stock must not become negative. Checkout must validate stock and use a safe reservation/decrement strategy to prevent overselling during concurrent purchases.
4. **Order snapshots:** Save product name, SKU, variant options, unit price and relevant description/specification snapshot on each order line. Later catalogue edits must not rewrite historical order details.
5. **Payment:** An order is paid only after verified confirmation from the payment provider or an authorised manual administrative action with an audit record.
6. **Webhook idempotency:** Repeated provider callbacks must not create duplicate payments, orders or stock deductions.
7. **Order status:** Keep payment status separate from fulfilment/order status. A paid order can still be processing, dispatched, delivered or cancelled under approved rules.
8. **Product condition:** Clearly distinguish brand-new, refurbished and used devices. Do not assume all products are new.
9. **Warranty and returns:** Store warranty metadata per product/variant where relevant. Publish only approved policy terms.
10. **Delivery:** Delivery zones, fees, estimated times and collection options are configurable. Do not hard-code a nationwide rate or promise an unsupported delivery time.
11. **Contact details:** WhatsApp number, phone number, email and physical address are configuration values, not hard-coded source constants.
12. **Admin actions:** Sensitive catalogue, inventory, order and payment overrides must be permission-checked and logged.

## 7. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Visitor can browse phones, laptops and tablets. | Must |
| FR-02 | Visitor can search products and filter/sort listings. | Must |
| FR-03 | Visitor can view complete product information and variants. | Must |
| FR-04 | Visitor can add, update and remove cart items. | Must |
| FR-05 | Guest can submit an order with contact and delivery details. | Must |
| FR-06 | Server validates price, stock and order totals. | Must |
| FR-07 | Customer can complete payment through the enabled payment provider. | Must |
| FR-08 | System verifies payment through server-side provider verification/webhook. | Must |
| FR-09 | Customer receives an order reference and confirmation state. | Must |
| FR-10 | Registered customer can view only their own order history. | Must |
| FR-11 | Authorised staff can manage products, variants, images and stock. | Must |
| FR-12 | Authorised staff can process orders and update fulfilment status. | Must |
| FR-13 | Administrator can manage categories, brands and basic homepage content. | Must |
| FR-14 | Administrator can configure delivery options and fees. | Must |
| FR-15 | System records important administrative changes. | Must |
| FR-16 | Customer can save wishlist items. | Should |
| FR-17 | Customer can submit a product review after purchase. | Could |
| FR-18 | Administrator can export basic reports. | Should |

## 8. Non-functional requirements

- **Responsive:** Fully usable on common Android and iOS screen widths, tablets and desktop browsers.
- **Accessibility:** Semantic HTML, keyboard navigation, visible focus, labelled controls, useful alt text and sufficient contrast. Aim for WCAG 2.2 AA for core flows.
- **Performance:** Optimise product images, avoid unnecessary client-side JavaScript, paginate listings and use caching carefully. Define and test Core Web Vitals before launch.
- **Security:** Follow Django and OWASP guidance; validate input server-side; use CSRF protection, secure cookies, rate limits on sensitive endpoints and least-privilege administration.
- **Reliability:** Payment callbacks and order processing must be idempotent and auditable.
- **Maintainability:** Modular Django apps and clear Next.js route/component separation. No giant components or duplicated business logic.
- **SEO:** Human-readable product/category URLs, metadata, canonical URLs, sitemap, robots rules and product structured data where accurate.
- **Observability:** Structured logs and error monitoring. Never log passwords, payment secrets, full card data or unnecessary personal information.
- **Backup and recovery:** Automated PostgreSQL backups, documented restore procedure and media backup/retention plan.

## 9. Acceptance criteria for MVP

The MVP is acceptable when:
- A visitor can browse and search the three supported product categories on mobile and desktop.
- A product page displays correct images, price, condition, variant options, stock status and specifications.
- A customer can add products to a cart and submit guest checkout.
- The backend recalculates totals and rejects unavailable or insufficient stock.
- A payment can be initiated in the provider's test environment and verified server-side.
- Duplicate webhook delivery does not double-process payment or inventory.
- An administrator can create a product, add images/variants, set stock, publish it and see it on the storefront.
- An authorised staff member can view an order and move it through allowed fulfilment states.
- Customer accounts cannot view another customer's orders.
- Core storefront and checkout flows are usable on narrow mobile screens.
- No real credentials, business-policy claims or invented company details are committed to the repository.

## 10. Open business inputs

These require confirmation before production launch:
- Trading enterprise name, logo, tagline and brand assets.
- Final accent colour and typography (the reference suggests blue, but the brand identity takes precedence).
- Business phone, WhatsApp, email, address and social accounts.
- Actual stock-management process and who can adjust inventory.
- Delivery locations, zones, charges, dispatch arrangements and estimated times.
- Whether customers may collect orders in person.
- Accepted payment methods and Paystack merchant account details.
- Whether cash on delivery or manual bank/mobile-money transfer is permitted.
- Warranty terms by product and supplier.
- Returns, refunds, exchanges and cancellation policies.
- Whether product reviews, discounts and wishlist are required for launch.
