# Deployment and operations

For one Hostinger **VPS** (shared hosting cannot run Django or PostgreSQL). Nothing here has run
on a server yet: the Compose file and Caddyfile are untested, because the setup machine has no
Docker. Rehearse on a staging domain first.

## What runs

| Service | Job |
|---|---|
| `proxy` (Caddy) | The only open ports. TLS certificates, uploaded pictures, Django admin files, routing. |
| `frontend` | Next.js storefront and staff screens. |
| `backend` | Django API under Gunicorn. |
| `jobs` | Every 5 minutes: check payments, then release expired orders. Daily: clear old sessions. |
| `release` | Runs once per release: migrations, rate-limit table, admin static files. |
| `db` | PostgreSQL 18. |
| `backup` | On demand: back up or restore. |

## First deployment

1. Point the domain's A record at the VPS. Allow only ports 22, 80 and 443 through the firewall.
2. Install Docker Engine with the Compose plugin, then get the code onto the server.
3. `cp infra/production.env.example production.env && chmod 600 production.env`, then fill it in.
4. Define `dc="docker compose --env-file production.env -f docker-compose.prod.yml"`, then:

```sh
$dc build
$dc up -d
$dc exec backend python manage.py setup_roles
$dc exec backend python manage.py createsuperuser
```

`setup_roles` resets the three staff groups to their defaults, so run it again only when a release
adds permissions. Use a long unique superuser password. Give daily staff their own accounts and a
role, not the superuser.

If another proxy or CDN (such as Cloudflare) sits in front of Caddy, configure Caddy's
`trusted_proxies`, or every visitor will share one rate limit.

## Release

```sh
$dc run --rm backup /scripts/backup.sh
git pull
# set APP_VERSION in production.env to the new commit
$dc build
$dc up -d
```

Keep the previous image tags.

## Rollback

1. Set `APP_VERSION` back to the previous tag and run `$dc up -d --no-build`.
2. Django does not undo migrations. If the release changed the database in a way the old code
   cannot use, restore the backup taken just before it (below). Orders placed since are lost, so
   first export them and check Paystack for payments in that window.

## Backups

`$dc run --rm backup /scripts/backup.sh` writes the database, the uploaded pictures and their
checksums to `./backups`, and deletes copies older than `BACKUP_KEEP_DAYS`. Nightly, in root's
crontab (adjust the path):

```
15 2 * * * cd /srv/store && docker compose --env-file production.env -f docker-compose.prod.yml run --rm backup /scripts/backup.sh >> /var/log/store-backup.log 2>&1
```

**A copy on the same server is not a backup.** Choose an off-server destination and copy
`./backups` there after each run. The files hold customer data: encrypt them and limit access.
`production.env` is not included; keep its values in a password manager.

## Restore

The script refuses a database that has tables or a media folder that has files.

```sh
$dc stop proxy frontend backend jobs
$dc exec db psql -U store -d postgres -c "ALTER DATABASE store RENAME TO store_broken"
$dc exec db createdb -U store store
# Only if the pictures are lost or damaged:
$dc rm -f backend proxy release
docker volume ls                  # find the volume whose name ends in _media
docker volume rm <project>_media
$dc run --rm backup /scripts/restore.sh 20260101T021500Z
$dc up -d
```

If the pictures are intact and only the database is wrong, keep the volume and point the script at
an empty folder: add `-e MEDIA_DIR=/tmp/media` after `run --rm`. Drop `store_broken` once the shop
is confirmed working. Practise a restore on staging before launch, and every few months.

## Monitoring

- Every service logs to Docker, rotated at 50 MB each: `$dc logs -f backend`. Django writes one
  JSON object per line, and Gunicorn logs each API request by path. The proxy keeps no access log,
  because it would record order access tokens and search terms.
- Health: `https://<domain>/api/v1/health/` returns 503 if the database is unreachable. Point an
  outside uptime monitor at it.
- **No error alerting is set up.** Until a service is chosen, search the logs for `"ERROR"` and
  `JOB FAILED` daily.
- Watch disk space and the admin **Payments to check** count.

## Payments on staging

1. Deploy to a staging domain with the test key.
2. Set the Paystack test webhook to `https://<staging>/api/v1/payments/paystack/webhook/`.
3. Pay, abandon, decline, and close the browser before returning. Confirm each order's state, and
   that the webhook appears in the log with a 200.
4. Only after the business approves: live key, `PAYSTACK_ALLOW_LIVE=true`, live webhook URL.

## Launch checklist

The business items in `07_TESTING_AND_ACCEPTANCE_PLAN.md` section 7, plus:

- [ ] Staging rehearsal: deploy, release, rollback and restore.
- [ ] Off-server backups and an uptime monitor working.
- [ ] Email provider set; password reset and order emails received.
- [ ] Real catalogue entered. Never run `seed_demo` in production.
- [ ] After HTTPS is confirmed, raise HSTS in `prod.py` and the Caddyfile.
- [ ] `SITE_INDEXABLE=true`, rebuild, then check `robots.txt` and `sitemap.xml`.
