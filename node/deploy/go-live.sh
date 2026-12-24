#!/bin/bash
# Moves the site from its test address to its real one, or back. Run as root.
#   bash go-live.sh vachana.sanchaya.net
#   bash go-live.sh --test new.sanchaya.net
set -euo pipefail
noindex=0
[ "${1:-}" != --test ] || { noindex=1; shift; }
address=${1:-}
[[ $address =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || { echo 'Usage: bash go-live.sh [--test] ADDRESS' >&2; exit 1; }
sed -i "s|^SITE_URL=.*|SITE_URL=https://$address|; s|^NOINDEX=.*|NOINDEX=$noindex|" /etc/vachana.env
grep -E '^(SITE_URL|NOINDEX)=' /etc/vachana.env
bash "$(dirname "$0")/restart.sh"
