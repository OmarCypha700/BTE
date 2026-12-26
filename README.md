# Electronics E-commerce Platform — Claude Code Project Pack

This package is the working product and engineering brief for building a Ghana-focused e-commerce website for a single trading enterprise selling **smartphones, laptops and tablets**.

The uploaded reference image in `references/storefront-design-reference.png` is the primary visual direction. It should guide the storefront composition, responsive behaviour, product presentation and overall visual character. It is a design reference, not a source of exact copy, brand identity, prices or business policies.

## Documents

| File | Purpose |
|---|---|
| `01_PRODUCT_REQUIREMENTS_DOCUMENT.md` | Product scope, users, requirements, business rules and MVP boundaries. |
| `02_SYSTEM_ARCHITECTURE_SPECIFICATION.md` | Application architecture, stack, security, integrations, deployment and operational design. |
| `03_DEVELOPMENT_ROADMAP.md` | Phased build order, milestones, dependencies and definition of done. |
| `04_TECHNICAL_DECISIONS_REGISTER.md` | Initial engineering decisions, rationale, alternatives and items requiring business confirmation. |
| `05_UI_UX_DESIGN_SPECIFICATION.md` | Visual direction, responsive layout, page structure, design tokens and interaction requirements. |
| `06_DATA_MODEL_AND_API_CONTRACT.md` | Suggested entities, relationships, endpoint conventions and checkout/payment contracts. |
| `07_TESTING_AND_ACCEPTANCE_PLAN.md` | Quality strategy, acceptance criteria, security checks and release checklist. |
| `CLAUDE.md` | Persistent repository-level instructions for Claude Code. |
| `CLAUDE_CODE_MASTER_PROMPT.md` | Main prompt to start Claude Code, inspect the repository and implement in controlled phases. |

## Important assumptions

The business name, logo, final brand colours, contact details, physical address, delivery rates, warranty terms, return policy, stock feed and payment account credentials have not been supplied. The application must therefore make these configurable and use clearly marked placeholders during development. Do not invent real business details or publish placeholder policies as final policies.

Initial product scope is limited to phones, laptops and tablets. The data model should remain extensible, but do not add unrelated categories (for example televisions, cameras, gaming equipment or home appliances) to the first release unless the business later requests them. Accessories may be added later through the category and product management features without requiring a redesign.

The solution is for one trading enterprise, not a marketplace or multi-vendor platform. The enterprise is assumed to manage its own product catalogue and stock. Delivery coverage, collection options and payment methods must be configurable because final operating policies are not yet confirmed.

## How to use this pack

1. Create or open the project repository.
2. Copy the contents of this package into the repository root, preserving the `references/` folder.
3. Start Claude Code from the repository root.
4. Paste `CLAUDE_CODE_MASTER_PROMPT.md` as the initial task.
5. Ask Claude to complete the repository assessment and Phase 0 planning before writing application code.
6. Approve implementation one milestone at a time. Do not ask Claude to generate the whole application in one unreviewed pass.

## Recommended initial stack

- Frontend: Next.js App Router, JavaScript (not TypeScript), Tailwind CSS and shadcn/ui.
- Backend: Django and Django REST Framework.
- Database: PostgreSQL.
- Authentication: Django session authentication using secure cookies and CSRF protection, with a same-origin `/api` reverse-proxy route in production where practical.
- Payments: Paystack integration behind a payment-provider service boundary; live credentials and live mode are added only after sandbox testing and business approval.
- Product media: Cloudflare R2 behind a storage adapter; local disk in development.
- Local development: Docker Compose where practical.
- Production: Dockerised services on a Hostinger VPS, deployed with Coolify or an equivalent container platform.

These are starting decisions, not a reason to ignore repository constraints. Claude must inspect the existing codebase and confirm compatibility before changing dependencies or generating scaffolding.

## Local development (Windows PowerShell)

Needs Python 3.12, Node 22.13 or newer (24 LTS for production) and PostgreSQL 18.
The current plan is in `docs/IMPLEMENTATION_PLAN.md`.

### Database (once)

Start the service from an administrator PowerShell, then create a development role and database.
`createuser` asks for the new role's password, then the `postgres` password.

```powershell
Start-Service postgresql-x64-18
& "C:\Program Files\PostgreSQL\18\bin\createuser.exe" -h localhost -U postgres --createdb --pwprompt store_dev
& "C:\Program Files\PostgreSQL\18\bin\createdb.exe" -h localhost -U postgres -O store_dev store_dev
```

`--createdb` lets the tests create their temporary database.

### Backend

From the repository root. Copy the example file, then fill in the secret key and database password in `.env`.

```powershell
Copy-Item .env.example .env
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements\dev.txt
backend\.venv\Scripts\python.exe backend\manage.py migrate
backend\.venv\Scripts\python.exe backend\manage.py runserver 127.0.0.1:8000
```

### Frontend (second terminal)

```powershell
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open http://localhost:3000. Health check: http://localhost:3000/api/v1/health/

### Store settings

Store administrators edit these at http://localhost:3000/admin/content: store details and
trust claims, the information pages (public only once marked approved) and homepage banners.
The superuser can also use http://localhost:3000/django-admin/.

To create the first superuser:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py createsuperuser
```

Blank values and unapproved claims show as "pending" in development and are hidden in
production builds.

### Catalogue and staff

Run from the repository root after migrating:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py setup_roles
```

```powershell
backend\.venv\Scripts\python.exe backend\manage.py seed_demo
```

`setup_roles` creates the Store administrator, Catalogue manager and Order manager groups.
`seed_demo` adds products marked as sample data; it refuses to run when `DEBUG` is off.

A superuser creates each staff account in http://localhost:3000/django-admin/: set
**Staff status** and add one group. Staff then work at http://localhost:3000/admin.
Uploaded pictures are saved in `backend/media/` (not in Git).

### Customer accounts and search engines

Customers register at `/account`. Ordering needs no account, and guest orders are never attached
to an account by email address. Password reset needs email: development prints it in the Django
terminal; production offers it only once `EMAIL_URL` is set.

The frontend reads `SITE_URL` and `SITE_INDEXABLE` **when it is built**. Search engines are kept
out until `SITE_INDEXABLE=true`.

### Orders and delivery

Run `migrate` and `setup_roles` again after updating, so roles gain the order permissions.

Checkout stays closed until a delivery option is active: add one at
http://localhost:3000/admin/delivery (Store administrator). `seed_demo` adds a sample one.

An unpaid order holds its stock for `ORDER_HOLD_MINUTES` (30). Schedule this every few
minutes so abandoned holds are freed even when nobody is shopping:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py release_expired_orders
```

Online payment arrives in Phase 4. To try fulfilment in development, mark an order paid
(replace the reference; works only with `DEBUG` on):

```powershell
backend\.venv\Scripts\python.exe backend\manage.py confirm_test_payment ORD-XXXXXXXXXX
```

### Payments (Paystack)

Put the test secret key in `.env` as `PAYSTACK_SECRET_KEY=sk_test_...`. Without a key, checkout still places orders but offers no payment.

Schedule both, in this order, every few minutes:

```powershell
backend\.venv\Scripts\python.exe backend\manage.py reconcile_payments
backend\.venv\Scripts\python.exe backend\manage.py release_expired_orders
```

In the Paystack dashboard, the test webhook URL is `https://<your domain>/api/v1/payments/paystack/webhook/` (with the final slash). Paystack cannot reach `localhost`; there, payment is confirmed when the customer returns or by `reconcile_payments`.

Development prints order emails in the Django terminal.

### Reports, deployment and backups

Sales and stock reports are at http://localhost:3000/admin/reports. For production see
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md) for what
is and is not verified.

### Checks

Run the backend commands from `backend\`.

```powershell
.venv\Scripts\python.exe -m pytest
.venv\Scripts\ruff.exe check .
.venv\Scripts\ruff.exe format --check .
```

Run the frontend commands from `frontend\`.

```powershell
npm run lint
npm test
npm run build
```

