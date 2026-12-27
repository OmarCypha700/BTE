# Test hosting: PythonAnywhere (free) and Vercel

A temporary public copy for testers. It is **not** for real customers: it uses SQLite, sends no
email and runs no scheduled jobs. Production hosting is covered in `DEPLOYMENT.md`.

In the steps below, replace `USERNAME` with your PythonAnywhere username and `PROJECT` with your
Vercel project name. An account on the EU system (`eu.pythonanywhere.com`) is closer to Ghana;
on the US system, drop the `.eu` from the addresses.

## Before you start

- The code must be in a **private** GitHub repository, on the branch you want to test.
- Type keys and passwords only into the hosts. Never commit them.
- Ask testers not to enter real personal details.

## 0. Put the code on GitHub

Create an **empty, private** repository on GitHub. Then, on your computer, in the project folder
(replace `BRANCH` with the branch you want to test):

```powershell
git remote add origin https://github.com/YOUR-ACCOUNT/YOUR-REPO.git
```

```powershell
git push -u origin BRANCH
```

## 1. Backend on PythonAnywhere

Open a **Bash console**. To clone a private repository, GitHub asks for a username and a token;
create a read-only token for this one repository. Run `ls /usr/bin/python3.*` first and check
that 3.12 is listed; it is the version the project is tested with.

```bash
git clone https://github.com/YOUR-ACCOUNT/YOUR-REPO.git ~/store
git checkout BRANCH
cd ~/store/backend
mkvirtualenv store --python=python3.12
pip install --no-cache-dir -r requirements/base.txt -c requirements/constraints.txt
```

Create `~/store/.env` (for example with `nano ~/store/.env`). Generate the secret key with
`python -c "import secrets; print(secrets.token_urlsafe(50))"`.

```ini
DJANGO_SECRET_KEY=paste-the-generated-value
DATABASE_URL=sqlite:////home/USERNAME/store/test.sqlite3
DJANGO_ALLOWED_HOSTS=USERNAME.eu.pythonanywhere.com
TRUSTED_PROXIES=2
```

Set up the database, sample products and your owner account:

```bash
export DJANGO_SETTINGS_MODULE=config.settings.testhost
python manage.py migrate
python manage.py setup_roles
python manage.py seed_demo --settings=config.settings.dev
python manage.py createsuperuser
python manage.py collectstatic --noinput
mkdir -p media
```

On the **Web** tab, add a web app with **Manual configuration** and Python 3.12. Then:

- **Virtualenv:** `store`
- **Source code:** `/home/USERNAME/store/backend`
- **WSGI configuration file:** replace its whole content with:

  ```python
  import os
  import sys

  sys.path.insert(0, "/home/USERNAME/store/backend")
  os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings.testhost"

  from django.core.wsgi import get_wsgi_application

  application = get_wsgi_application()
  ```

- **Static files:**

  | URL | Directory |
  |---|---|
  | `/django-static/` | `/home/USERNAME/store/backend/staticfiles` |
  | `/media/` | `/home/USERNAME/store/backend/media` |

- **Force HTTPS:** on.

Press **Reload**, then open `https://USERNAME.eu.pythonanywhere.com/api/v1/health/`. It should
answer without an error. If not, read the error log and the server log linked on the Web tab.

## 2. Website on Vercel

Import the same repository.

- **Root Directory:** `frontend`
- **Production Branch** (Settings, Environments): the branch you want to test.
- **Function region** (Settings, Functions): one in Europe.
- **Environment variables:**

  | Name | Value |
  |---|---|
  | `BACKEND_ORIGIN` | `https://USERNAME.eu.pythonanywhere.com` |
  | `SITE_URL` | `https://PROJECT.vercel.app` |

Leave `SITE_INDEXABLE` unset, so search engines are told not to list the site.

Deploy. If the address Vercel gives you differs from `SITE_URL`, correct the variable and
redeploy: it is fixed when the site is built, and so is `BACKEND_ORIGIN`.

## 3. Join the two

Add to `~/store/.env`, then press **Reload** on the PythonAnywhere Web tab:

```ini
SITE_URL=https://PROJECT.vercel.app
DJANGO_CSRF_TRUSTED_ORIGINS=https://PROJECT.vercel.app
```

Give testers **only** `https://PROJECT.vercel.app`. Sign-in and checkout are refused on Vercel's
per-deployment preview addresses.

## 4. Payments (optional)

In a PythonAnywhere console, run `curl -I https://api.paystack.co`. A `403`, or any message
mentioning the proxy, means the free plan blocks it: leave the key out. Otherwise, add your Paystack **test** key to `.env` as `PAYSTACK_SECRET_KEY=sk_test_...` and reload. In the
Paystack dashboard (test mode), set the webhook URL to
`https://PROJECT.vercel.app/api/v1/payments/paystack/webhook/`.

## 5. Check before sharing

- [ ] `https://PROJECT.vercel.app/api/v1/health/` answers. The address ends in `/`, as every
      API address does; if this fails, sign-in and checkout will too.
- [ ] Home page shows the sample products.
- [ ] Sign in as the owner at `/account`, then open `/admin`.
- [ ] Set the store name under **Content** (the new database starts without it).
- [ ] Upload a product photo and a logo, and confirm both appear. This also shows that
      uploads work through Vercel.
- [ ] Place an order on a phone.
- [ ] Create staff accounts for testers who need the staff screens, with strong passwords.

## Things testers may see that are not design faults

- **"Unavailable" messages when several people test at once.** The free plan handles one request
  at a time and has a small daily CPU allowance.
- **No emails**, so password reset and order emails do not arrive.
- **Unpaid orders** release their stock only when someone gets a quote, checks out or views an
  order.
- **Unfinished payments** are not rechecked automatically. To recheck them:

  ```bash
  workon store
  cd ~/store/backend
  python manage.py reconcile_payments --settings=config.settings.testhost
  ```

## Keeping it running

- A free web app expires after a month unless you renew it on the Web tab.
- To update:

  ```bash
  workon store
  cd ~/store && git pull
  cd backend
  export DJANGO_SETTINGS_MODULE=config.settings.testhost
  pip install --no-cache-dir -r requirements/base.txt -c requirements/constraints.txt
  python manage.py migrate
  python manage.py collectstatic --noinput
  ```

  Then press **Reload**. Vercel redeploys by itself when you push.

## Not verified

These steps have not been run on PythonAnywhere or Vercel. Locally, the test settings were run
with SQLite against a production build of the website. Confirm on the real hosts: that the free
plan offers the two static file mappings, that API addresses keep their final `/` through
Vercel, that uploads pass through Vercel, and that
`TRUSTED_PROXIES=2` is right (if it is wrong, all testers share one sign-in limit).
