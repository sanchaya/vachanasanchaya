#!/bin/bash
# Brings the newest code to the server and restarts the site. Run as root.
set -euo pipefail
cd /srv/vachana
git pull -q --ff-only
cd node
# No package may run a program of its own while it is installed.
npm ci --ignore-scripts --no-audit --no-fund
npm run build
[ "${1:-}" = --no-restart ] && exit
bash deploy/restart.sh
