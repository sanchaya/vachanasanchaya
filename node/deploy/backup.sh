#!/bin/sh
# Installed as /etc/cron.daily/vachana-backup. Keeps two weeks of the database.
set -e
umask 077
f=/srv/backups/vachana-$(date +%F).sqlite3
sqlite3 -cmd '.timeout 10000' /srv/vachana-data/vachana.sqlite3 ".backup '$f'"
test "$(sqlite3 "$f" 'PRAGMA quick_check')" = ok
gzip -f "$f"
find /srv/backups -name 'vachana-*.sqlite3.gz' -mtime +14 -delete
