# Deployment

The site runs on its own new server. It takes the database from the Rails server and nothing else.

## The server to order

| | |
| --- | --- |
| System | Ubuntu 26.04 LTS. Its own Node.js is new enough (22.22). Ubuntu 24.04 is not: it has Node.js 18. |
| Processor and memory | 2 cores and 4 GB. Two processes of the site use about 1.2 GB at full load. |
| Disk | 40 GB SSD |
| Place | India, near most readers |

Solr, Memcached, Ruby and Passenger are not needed. MySQL is only needed if you choose it as the database ([Databases](databases.md)).

Run the commands below as root.

## Prepare the server

```sh
apt update && apt upgrade -y
apt install -y nodejs npm nginx sqlite3 git curl ufw unattended-upgrades apache2-utils
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw enable
useradd --system --home-dir /srv/vachana-data --shell /usr/sbin/nologin vachana
install -d -o vachana -g vachana -m 700 /srv/vachana-data
install -d -m 700 /srv/backups
```

Sign in with an SSH key. Once that works, put `PasswordAuthentication no` in `/etc/ssh/sshd_config.d/00-keys.conf` and run `systemctl reload ssh`.

## Install

```sh
git clone https://github.com/sanchaya/vachanasanchaya /srv/vachana
cd /srv/vachana/node && npm ci && npm run build
```

The code belongs to root and the site runs as `vachana`, so the site cannot change its own code. The data folder is outside the code folder, so that an update never touches it.

## Bring the data

On the Rails server, make a MySQL user that can only read, for the time of the move:

```sql
CREATE USER 'mover'@'127.0.0.1' IDENTIFIED BY '...';
GRANT SELECT ON vachana.* TO 'mover'@'127.0.0.1';
```

On the new server, open a tunnel to it in one terminal. The database is never opened to the internet.

```sh
ssh -N -L 3307:127.0.0.1:3306 you@old-server
```

In another terminal, copy the data, add the dictionary, and correct the words damaged by an old font conversion:

```sh
cd /srv/vachana/node
git clone --depth 1 https://github.com/sanchaya/classical-kannada /srv/classical-kannada
DB=/srv/vachana-data/vachana.sqlite3
as_site() { runuser -u vachana -- "$@"; }
as_site npm run import -- mysql://mover:PASSWORD@127.0.0.1:3307/vachana $DB
as_site npm run import-dictionary -- /srv/classical-kannada/texts/lex $DB
as_site env DATABASE=$DB npm run repair-text -- /srv/vachana-data/repair.csv --apply
curl -fL -o /tmp/alar.yml https://raw.githubusercontent.com/alar-dict/data/master/alar.yml
as_site npm run import-alar -- /tmp/alar.yml $DB
```

Compare the counts the import prints with the Rails site. `repair.csv` lists every corrected word and those a person should decide. Without the dictionaries, words have fewer meanings. Import Alar after `repair-text`, which takes every word of the dictionary as correct. Afterwards, remove the MySQL user: `DROP USER 'mover'@'127.0.0.1';`.

If nobody can sign in as an administrator, make one with `npm run create-admin` ([README](../README.md)).

## Run it

Settings, in `/etc/vachana.env`. Make it readable by root only: `chmod 600 /etc/vachana.env`.

```sh
NODE_ENV=production
# From: openssl rand -hex 32
SECRET_KEY=...
SITE_URL=https://vachana.sanchaya.net
DATABASE=/srv/vachana-data/vachana.sqlite3
PROCESSES=2
SMTP_URL=smtp://localhost:25
```

`/etc/systemd/system/vachana.service`:

```ini
[Unit]
Description=Vachana Sanchaya
After=network.target

[Service]
User=vachana
WorkingDirectory=/srv/vachana/node
EnvironmentFile=/etc/vachana.env
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning src/server.js
Restart=always
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
NoNewPrivileges=true
ReadWritePaths=/srv/vachana-data

[Install]
WantedBy=multi-user.target
```

Then `systemctl daemon-reload && systemctl enable --now vachana`, and `journalctl -u vachana` shows what it says.

## nginx and the certificate

The domain is behind Cloudflare. In Cloudflare, under SSL/TLS, make an origin certificate for `sanchaya.net` and `*.sanchaya.net`, save it as `/etc/ssl/vachana.pem` and its key as `/etc/ssl/vachana.key` (`chmod 600`). The mode "Full (strict)" makes Cloudflare check it. That mode covers every site of the domain, so first make sure the other sites have valid certificates too, or set it for this address alone with a configuration rule.

`/etc/nginx/sites-available/vachana`, linked from `sites-enabled` (remove the link named `default`):

```nginx
server {
  listen 443 ssl;
  http2 on;
  server_name vachana.sanchaya.net www.vachana.sanchaya.net;
  ssl_certificate /etc/ssl/vachana.pem;
  ssl_certificate_key /etc/ssl/vachana.key;
  client_max_body_size 1m;
  include /etc/nginx/cloudflare.conf;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
server {
  listen 80;
  server_name vachana.sanchaya.net www.vachana.sanchaya.net;
  return 301 https://vachana.sanchaya.net$request_uri;
}
```

`X-Forwarded-For` must be set as above. The limits for each visitor depend on it, and `$proxy_add_x_forwarded_for` would let a visitor invent an address.

Behind Cloudflare, nginx sees Cloudflare's address instead of the visitor's, and all visitors would share one limit. This file puts the visitor's address back:

```sh
{ for v in 4 6; do curl -fsS https://www.cloudflare.com/ips-v$v; echo; done | sed '/^$/d; s/.*/set_real_ip_from &;/'
  echo 'real_ip_header CF-Connecting-IP;'; } > /etc/nginx/cloudflare.conf
cat /etc/nginx/cloudflare.conf   # about 22 lines of addresses, then real_ip_header
nginx -t && systemctl reload nginx
```

## Update

```sh
cd /srv/vachana && git pull && cd node && npm ci && npm run build && systemctl restart vachana
```

A restart takes about ten seconds, while the words are counted. Missing tables and columns are added at the start. Nothing is ever removed.

## Backups

SQLite may be copied while the site is running, but only with its own command. A plain `cp` can miss the latest edits. `/etc/cron.daily/vachana-backup`, made executable with `chmod 755`, keeps two weeks:

```sh
#!/bin/sh
set -e
umask 077
f=/srv/backups/vachana-$(date +%F).sqlite3
sqlite3 -cmd '.timeout 10000' /srv/vachana-data/vachana.sqlite3 ".backup '$f'"
test "$(sqlite3 "$f" 'PRAGMA quick_check')" = ok
gzip -f "$f"
find /srv/backups -name 'vachana-*.sqlite3.gz' -mtime +14 -delete
```

Copy `/srv/backups` to another machine as well, and try a backup now and then with `DATABASE=... npm start`. The backup holds email addresses, password fingerprints and donor details, so protect it like the site itself. With MySQL or MariaDB, use `mysqldump --single-transaction`.

## Switching from the Rails site

1. Give the new site a test address, such as `new.vachana.sanchaya.net`, or a name directly under `sanchaya.net` if Cloudflare's certificate does not cover the longer one. Use the same nginx settings with that name, `SITE_URL` with that address, and `NOINDEX=1`, so that search engines do not list it. It holds real accounts, so ask for a password in nginx: `htpasswd -c /etc/nginx/test.htpasswd editor`, then `auth_basic "Test"; auth_basic_user_file /etc/nginx/test.htpasswd;` in the `server` block. Let the editors try it for a week or two.
2. Set `ANALYTICS_ID`, `AMAZON_TAG`, `SMTP_URL` and `RAZORPAY_WEBHOOK_SECRET`. Send yourself a password link.
3. Find out how Google Search Console proves ownership today, and keep that method working. See [Search engines](search-engines.md).
4. On the day, ask editors to stop, and stop the Rails site or make it read-only.
5. Stop the new site, move the test database away, and repeat "Bring the data". Start the site again and compare the counts.
6. Take out `NOINDEX` and the password, and set `SITE_URL` and `server_name` to the real address. Check that `curl -sI --resolve vachana.sanchaya.net:443:127.0.0.1 -k https://vachana.sanchaya.net/` answers 200 without `x-robots-tag`.
7. In Cloudflare, change the address of `vachana.sanchaya.net` to the new server. It takes effect within minutes.
8. In Razorpay, point the webhook for `payment.captured` to `/donations/webhook`, and make a small test payment.
9. Submit the new sitemap in Search Console.

Keep the Rails server for a month. Going back means changing the address in Cloudflare again. Edits made on the new site in between would have to be entered again.
