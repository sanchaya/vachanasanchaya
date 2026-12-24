#!/bin/bash
# Prepares a fresh Ubuntu 26.04 server for the site. Run as root. Safe to run again: it keeps the settings and the data.
#   curl -fsSLO https://raw.githubusercontent.com/sanchaya/vachanasanchaya/master/node/deploy/setup.sh
#   bash setup.sh new.sanchaya.net        the address where the site is tried out first
set -euo pipefail
address=${1:-}
branch=${BRANCH:-master}
repo=${REPO:-https://github.com/sanchaya/vachanasanchaya}
fail() { echo "$*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || fail 'Run this as root.'
[[ $address =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || fail 'Usage: bash setup.sh new.sanchaya.net'
. /etc/os-release
[ "$ID $VERSION_ID" = 'ubuntu 26.04' ] || fail "This needs Ubuntu 26.04. This server has $PRETTY_NAME."
grep -qsE '^(ssh|ecdsa|sk-)' /root/.ssh/authorized_keys || fail 'There is no SSH key for root yet. Add one first, because this turns off signing in with a password.'

echo '1 of 5: system updates and programs'
export DEBIAN_FRONTEND=noninteractive
apt-get -o Acquire::Retries=3 update -q
apt-get -o Acquire::Retries=3 upgrade -yq
apt-get -o Acquire::Retries=3 install -yq --no-install-recommends nodejs npm sqlite3 git curl ca-certificates ufw unattended-upgrades openssh-server
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 16) ? 0 : 1)' || fail "Node.js $(node -v) is too old. The site needs 22.16."

echo '2 of 5: sign in with a key only, and close every other door'
printf 'PasswordAuthentication no\nKbdInteractiveAuthentication no\nPermitRootLogin prohibit-password\n' > /etc/ssh/sshd_config.d/00-keys.conf
mkdir -p /run/sshd && sshd -t
systemctl reload-or-restart ssh
ufw default deny incoming
ufw allow OpenSSH
ufw --force enable
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades

echo '3 of 5: the code'
id vachana >/dev/null 2>&1 || useradd --system --home-dir /srv/vachana-data --shell /usr/sbin/nologin vachana
install -d -o vachana -g vachana -m 700 /srv/vachana-data
install -d -m 700 /srv/backups
# Only the folder node/ comes to the server. The old Rails app in the same repository does not.
[ -d /srv/vachana/.git ] || git clone -q --filter=blob:none --sparse --branch "$branch" "$repo" /srv/vachana
git -C /srv/vachana sparse-checkout set --no-cone /node/
bash /srv/vachana/node/deploy/update.sh --no-restart

echo '4 of 5: settings'
if [ ! -e /etc/vachana.env ]; then
  (umask 077; cat > /etc/vachana.env <<ENV
NODE_ENV=production
SECRET_KEY=$(openssl rand -hex 32)
SITE_URL=https://$address
# 1 keeps search engines away while the site is tried out. deploy/go-live.sh takes it out.
NOINDEX=1
DATABASE=/srv/vachana-data/vachana.sqlite3
FEEDBACK_FILE=/srv/vachana-data/feedback.csv
PROCESSES=2
MAIL_FROM=info@sanchaya.net
# To use one of these, take out the # in front and fill it in. What they mean: node/README.md
#SMTP_URL=
#AMAZON_TAG=
#ANALYTICS_ID=
#RAZORPAY_WEBHOOK_SECRET=
#GOOGLE_SITE_VERIFICATION=
ENV
  )
fi

echo '5 of 5: the service and the daily backup'
install -m 644 /srv/vachana/node/deploy/vachana.service /etc/systemd/system/vachana.service
install -m 755 /srv/vachana/node/deploy/backup.sh /etc/cron.daily/vachana-backup
systemctl daemon-reload
systemctl enable -q vachana
echo 'Ready. Next: load the data with  bash /srv/vachana/node/deploy/load-data.sh FILE'
