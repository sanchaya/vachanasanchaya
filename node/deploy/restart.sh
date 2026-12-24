#!/bin/bash
# Restarts the site and waits until it answers. Run as root.
set -euo pipefail
systemctl restart vachana
for _ in $(seq 90); do
  if curl -fsS -m 5 -o /dev/null -H 'X-Forwarded-Proto: https' http://127.0.0.1:3000/ 2>/dev/null; then echo 'The site is running.'; exit; fi
  sleep 1
done
echo 'The site does not answer. Its last messages:' >&2
journalctl -u vachana -n 30 --no-pager >&2
exit 1
