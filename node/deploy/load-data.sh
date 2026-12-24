#!/bin/bash
# Puts a prepared SQLite file in place as the site's database. Run as root. The database that was there is kept beside it.
#   bash load-data.sh /root/vachana-for-server.sqlite3
set -euo pipefail
file=${1:-}
data=/srv/vachana-data
db=$data/vachana.sqlite3
[ -f "$file" ] || { echo 'Usage: bash load-data.sh FILE' >&2; exit 1; }
[ "$(sqlite3 -readonly "$file" 'PRAGMA integrity_check')" = ok ] || { echo 'The file is damaged. Copy it again. Nothing was changed.' >&2; exit 1; }
count=$(sqlite3 -readonly "$file" 'SELECT COUNT(*) FROM vachanas')
[ "$count" -gt 0 ] || { echo 'The file holds no vachanas. Nothing was changed.' >&2; exit 1; }
install -o vachana -g vachana -m 600 "$file" "$data/incoming.sqlite3"
systemctl stop vachana
if [ -e "$db" ]; then
  kept=$data/before-$(date +%F-%H%M%S)
  for end in '' -wal -shm; do [ ! -e "$db$end" ] || mv "$db$end" "$kept.sqlite3$end"; done
  echo "The earlier database is kept as $kept.sqlite3"
fi
mv "$data/incoming.sqlite3" "$db"
echo "$count vachanas loaded."
bash "$(dirname "$0")/restart.sh"
