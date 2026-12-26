#!/bin/sh
# Restore one backup into an EMPTY database and an EMPTY media folder.
# Usage: restore.sh 20260101T000000Z
set -eu
: "${BACKUP_DIR:?}" "${MEDIA_DIR:?}" "${PGDATABASE:?}"
stamp="${1:?give the backup stamp}"

(cd "$BACKUP_DIR" && sha256sum -c "$stamp.sha256")
tables=$(psql -tAc "select count(*) from pg_tables where schemaname = 'public'")
if [ "$tables" != "0" ]; then
  echo "Refusing: database $PGDATABASE is not empty." >&2
  exit 1
fi
mkdir -p "$MEDIA_DIR"
if [ -n "$(ls -A "$MEDIA_DIR")" ]; then
  echo "Refusing: $MEDIA_DIR is not empty." >&2
  exit 1
fi

pg_restore --no-owner --exit-on-error --single-transaction --dbname="$PGDATABASE" "$BACKUP_DIR/db-$stamp.dump"
tar -xzf "$BACKUP_DIR/media-$stamp.tar.gz" -C "$MEDIA_DIR"
echo "Restore $stamp done"
