# Acceptance status

26 December 2026, on the development machine. "Met" means covered by automated tests or a browser
check here. None of it has run on a server.

## Must requirements (PRD section 7)

| ID | Requirement | Status | Evidence or gap |
|---|---|---|---|
| FR-01 to 03 | Browse, search, filter, product details | Met | `test_public_catalogue.py`; browser |
| FR-04 to 06 | Cart, guest order, server-side totals | Met | `test_orders.py`, `test_concurrency.py`; keyboard-only purchase |
| FR-07, 08 | Pay and verify | **Partly** | `payments/tests`; Paystack test-mode mobile money worked. Card, decline and a real webhook not tried. |
| FR-09 | Order reference and state | Met | Order page |
| FR-10 | Own order history only | Met | `test_customers.py` |
| FR-11, 12, 14 | Staff products, stock, orders, delivery | Met | `test_staff_api.py`, `test_staff_orders.py` |
| FR-13 | Categories, brands, homepage content | Met | `test_content.py`; browser |
| FR-15 | Record important changes | Met | Audit log |

Should and Could: reports with CSV export (FR-18) are built. Wishlist (FR-16) and reviews (FR-17)
are not.

## Phase 6 exit criteria

| Criterion | Status |
|---|---|
| All Must requirements pass | **Not met**: FR-07 and FR-08 need the staging webhook test. |
| No critical or high security issues open | Met for what was reviewed. Not an independent audit. |
| Backup restore tested | Met for the scripts, on Windows with PostgreSQL 18. **Not** inside the containers. |
| Production payment flow approved and tested | **Not met** |
| Business signs off delivery, warranty and returns | **Not met** |

## Also not verified

- Docker images, Compose, Caddy, TLS, Gunicorn and the release rollback.
- Email delivery.
- Real Android and iOS devices; screen readers; a full colour-contrast audit.
- Core Web Vitals on a real network. Locally, at 375 px: LCP 0.4 to 0.5 s, CLS 0.
