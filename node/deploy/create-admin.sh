#!/bin/bash
# Makes an administrator and prints the link where that person chooses a password. Run as root.
#   bash create-admin.sh "Name" name@example.org
set -euo pipefail
cd "$(dirname "$0")/.."
mapfile -t settings < <(grep -E '^[A-Z_]+=' /etc/vachana.env)
runuser -u vachana -- env "${settings[@]}" npm run -s create-admin -- "$@"
