# Claude Code Repository Instructions

You are implementing a Ghana-focused e-commerce platform for one trading enterprise selling phones, laptops and tablets. Before coding, read the project documents in this order:

1. `README.md`
2. `01_PRODUCT_REQUIREMENTS_DOCUMENT.md`
3. `02_SYSTEM_ARCHITECTURE_SPECIFICATION.md`
4. `03_DEVELOPMENT_ROADMAP.md`
5. `04_TECHNICAL_DECISIONS_REGISTER.md`
6. `05_UI_UX_DESIGN_SPECIFICATION.md`
7. `06_DATA_MODEL_AND_API_CONTRACT.md`
8. `07_TESTING_AND_ACCEPTANCE_PLAN.md`

Use `references/storefront-design-reference.png` as the primary visual reference.

## Non-negotiable project rules

- Use JavaScript, not TypeScript. Do not create `.ts` or `.tsx` files unless the owner explicitly changes this requirement.
- Use Next.js for the frontend and Django REST Framework for the backend unless repository inspection establishes a concrete reason to change.
- Use PostgreSQL for transactional data.
- Keep the solution single-enterprise and single-currency (GHS) for the initial release.
- Keep the initial customer-facing catalogue focused on Phones, Laptops and Tablets.
- Do not build marketplace, POS, ERP, native-app, loyalty or AI features in the MVP.
- Do not invent the enterprise name, logo, phone, WhatsApp number, email, address, warranty, return policy, delivery prices or delivery promises. Use editable placeholders and clearly mark them as requiring owner input.
- Do not add fake product ratings, testimonials, sales rankings or trust claims. Seed products must be clearly marked as demo data.
- Do not hard-code product prices, stock, delivery fees, policy text or business contact details in UI components.
- Backend is authoritative for price, stock, discounts, delivery fees, order totals, permissions and payment state.
- Use decimal-safe currency handling; never use JavaScript or Python floating-point calculations for financial totals.
- Never mark an order paid from a frontend redirect alone. Verify provider status server-side and make webhook processing idempotent.
- Never store card numbers, CVV, payment secrets or tokens in localStorage.
- Enforce permissions in Django, not only in the frontend.
- Use Django migrations and tests for schema changes.
- Keep order-item snapshots immutable and preserve historical records.
- Do not commit credentials, production customer data or `.env` files.

## Engineering workflow

- Inspect before modifying. Do not overwrite an existing application or replace configuration without explaining why.
- Work in the roadmap order. Complete one phase/milestone at a time.
- Before each phase, state the intended changes and important assumptions.
- Prefer small, focused modules and reusable components over giant files.
- Keep business logic in backend services/domain functions, not duplicated across React components or serializers.
- Validate all inputs on the backend, even when frontend validation exists.
- Add tests for every important business rule and bug fix.
- Run the relevant tests, lint and build commands after changes. Report only checks that were actually executed.
- Do not suppress errors, disable linting or weaken tests just to obtain a passing build.
- Do not install a dependency without explaining why it is needed and checking whether an existing dependency can do the job.
- Update the relevant documentation when a technical decision or API contract changes.
- If a decision is marked Open in the TDR, propose an option with trade-offs instead of silently deciding.
- When a requirement is ambiguous but implementation can safely proceed, use a configurable placeholder and record the assumption. Ask the owner only when the missing decision blocks safe implementation.

## Frontend quality rules

- Match the design reference's white/light-grey surfaces, dark announcement bar, blue accent direction, spacious layout, product-led hero and compact product cards.
- Design mobile intentionally; do not merely shrink desktop layouts.
- Provide loading, empty, error, success and disabled states for data-driven interactions.
- Use accessible semantic HTML, keyboard interactions, labels and visible focus.
- Avoid fake content. If demo data is needed, label it as sample/seed data.
- Keep currency formatting consistent as GH₵ and source values from API data.
- Use Next.js image optimisation correctly; do not use arbitrary image URLs from untrusted user input.

## Backend quality rules

- Use DRF serializers and explicit permission classes.
- Use transactional service functions for checkout, stock changes and payment transitions.
- Use database constraints and row-level locking/conditional updates where required for inventory concurrency.
- Keep order status separate from payment status.
- Verify payment amount, currency, provider reference and order association.
- Make webhook handling signature-verified and idempotent.
- Keep an audit trail for sensitive administrative overrides.
- Return safe, predictable API errors; do not expose stack traces in production.

## Phase completion report

At the end of each milestone, report:
1. What was implemented.
2. Important files changed.
3. Migrations created/applied.
4. Tests, lint and build commands actually run, with results.
5. Known limitations, assumptions and unresolved decisions.
6. The next recommended roadmap milestone.

Do not proceed to the next major milestone until the current one has working acceptance criteria and the owner has had an opportunity to review it.
