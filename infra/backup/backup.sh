#!/bin/sh
# Back up the database and uploaded pictures, verify the files, then delete old ones.
# Uses the PG* variables, plus BACKUP_DIR, MEDIA_DIR and KEEP_DAYS.
set -eu
: "${BACKUP_DIR:?}" "${MEDIA_DIR:?}" "${PGDATABASE:?}"
KEEP_DAYS="${KEEP_DAYS:-14}"
umask 077
mkdir -p "$BACKUP_DIR"
stamp=$(date -u +%Y%m%dT%H%M%SZ)

pg_dump --format=custom --no-owner --file="$BACKUP_DIR/db-$stamp.dump.partial"
pg_restore --list "$BACKUP_DIR/db-$stamp.dump.partial" >/dev/null
mv "$BACKUP_DIR/db-$stamp.dump.partial" "$BACKUP_DIR/db-$stamp.dump"
tar -czf "$BACKUP_DIR/media-$stamp.tar.gz" -C "$MEDIA_DIR" .
(cd "$BACKUP_DIR" && sha256sum "db-$stamp.dump" "media-$stamp.tar.gz" >"$stamp.sha256")

# Reached only when everything above succeeded.
find "$BACKUP_DIR" -maxdepth 1 -type f \
  \( -name 'db-*.dump*' -o -name 'media-*.tar.gz' -o -name '*.sha256' \) \
  -mtime +"$KEEP_DAYS" -delete
echo "Backup $stamp done"
