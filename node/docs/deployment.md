# Deployment

## What the server needs

Node.js 22.16 or newer, a proxy that handles HTTPS (nginx is used below), and about 1 GB of free memory for each process. Solr, Memcached, Ruby and Passenger are not needed. MySQL is only needed if you choose it as the database.

## Install

```sh
git clone https://github.com/sanchaya/vachanasanchaya /srv/vachana
cd /srv/vachana/node
npm ci
npm run build
npm run import -- mysql://user:password@localhost/vachana /srv/vachana-data/vachana.sqlite3
```

Keep the data folder outside the code folder, so that an update never touches it.

Settings, in `/etc/vachana.env`, readable by root only:

```sh
NODE_ENV=production
SECRET_KEY=...                 # openssl rand -hex 32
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

nginx:

```nginx
server {
  listen 443 ssl;
  http2 on;
  server_name vachana.sanchaya.net www.vachana.sanchaya.net;
  # ssl_certificate and ssl_certificate_key go here
  client_max_body_size 1m;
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

## Update

```sh
cd /srv/vachana && git pull && cd node && npm ci && npm run build && systemctl restart vachana
```

A restart takes about ten seconds, while the words are counted. Missing tables and columns are added at the start. Nothing is ever removed.

## Backups

SQLite may be copied while the site is running, but only with its own command. A plain `cp` can miss the latest edits.

```sh
sqlite3 /srv/vachana-data/vachana.sqlite3 ".backup '/srv/backups/vachana-$(date +%F).sqlite3'"
```

Run it every night with cron, keep some copies on another machine, and try one now and then with `DATABASE=... npm start`. The backup holds email addresses, password fingerprints and donor details, so protect it like the site itself. With MySQL or MariaDB, use `mysqldump --single-transaction`.

## Switching from the Rails site

1. Set up the new site on a test address and let the editors try it for a week or two.
2. Set `ANALYTICS_ID`, `SMTP_URL` and `RAZORPAY_WEBHOOK_SECRET`. Send yourself a password link. In Razorpay, point the webhook for `payment.captured` to `/donations/webhook`, and make a small test payment.
3. Find out how Google Search Console proves ownership today, and keep that method working. See [Search engines](search-engines.md).
4. On the day, ask editors to stop. Put the old site in read-only mode or stop it.
5. Import once more into a new file, and compare the counts it prints.
6. Point nginx to the new app. Keep the Rails app and its database for a month. Going back means pointing nginx to it again. Edits made on the new site in between would have to be entered again.
7. Submit the new sitemap in Search Console.
8. Change the secret keys in the Rails app's `config/initializers`. They are in the public history of this repository.
