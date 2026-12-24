# Deployment

The site runs on its own new server. Only checked data comes over from the old one, and no code or settings.

## The server to order

| | |
| --- | --- |
| System | Ubuntu 26.04 LTS. Its own Node.js is new enough (22.22). Ubuntu 24.04 is not: it has Node.js 18. |
| Processor and memory | 2 cores and 4 GB. Two processes of the site use about 1.2 GB at full load. |
| Disk | 40 GB SSD |
| Place | India, near most readers |

Solr, Memcached, Ruby and Passenger are not needed. MySQL is only needed if you choose it as the database ([Databases](databases.md)).

Take the image of a new, empty server. Do not restore a copy of another server.

## Set it up

Sign in as root with an SSH key, then:

```sh
curl -fsSLO https://raw.githubusercontent.com/sanchaya/vachanasanchaya/master/node/deploy/setup.sh
bash setup.sh new.sanchaya.net
```

The address is the one where the site is tried out first. The script takes a few minutes and is safe to run again. It

- installs updates, and lets the server install security updates by itself,
- turns off signing in with a password, and closes every port but SSH,
- brings only the folder `node/` of this repository to `/srv/vachana`. The Rails app stays out,
- makes `/etc/vachana.env` with a new secret key. Only root can read it,
- installs the service and a daily backup.

The code belongs to root and the site runs as `vachana`, so the site cannot change its own code. It can write only to `/srv/vachana-data`, which an update never touches.

| Script in `/srv/vachana/node/deploy` | What it does |
| --- | --- |
| `load-data.sh FILE` | Checks a SQLite file and puts it in place as the database. The one before it is kept beside it. |
| `create-admin.sh "Name" EMAIL` | Makes an administrator and prints a link to choose a password. |
| `restart.sh` | Restarts the site and waits until it answers. Use it after changing `/etc/vachana.env`. |
| `update.sh` | Brings the newest code and restarts. |
| `go-live.sh ADDRESS` | Changes the address of the site and lets search engines in. With `--test` before the address, keeps them out. |

A restart takes about ten seconds, while the words are counted. Missing tables and columns are added at the start. Nothing is ever removed. `journalctl -u vachana` shows what the site says.

## Bring the data

Make the database on your own computer and copy the finished SQLite file to the server. The new server never connects to the old one.

```sh
scp vachana.sqlite3 root@SERVER:/root/
ssh root@SERVER bash /srv/vachana/node/deploy/load-data.sh /root/vachana.sqlite3
```

To make such a file from a MySQL database, load the dump into a MySQL on your computer that holds nothing else, then:

```sh
cd node
git clone --depth 1 https://github.com/sanchaya/classical-kannada ../../classical-kannada
DB=data/vachana.sqlite3
npm run import -- mysql://user:password@127.0.0.1/vachana $DB
npm run import-dictionary -- ../../classical-kannada/texts/lex $DB
DATABASE=$DB npm run repair-text -- data/repair.csv --apply
curl -fL -o data/alar.yml https://raw.githubusercontent.com/alar-dict/data/master/alar.yml
npm run import-alar -- data/alar.yml $DB
```

Compare the counts the import prints with the old site. `repair.csv` lists every corrected word and those a person should decide. Import Alar after `repair-text`, which takes every word of the dictionary as correct. The import also copies accounts, with their roles and passwords, and donors. Look through them before the file goes anywhere, and take out what the new site does not need.

## Open it to visitors

The site listens only on the server itself, on port 3000. A Cloudflare Tunnel brings the visitors, so no web port is open and no certificate is needed on the server.

1. In Cloudflare, open **Networking**, **Tunnels** and create a tunnel. It shows a long token. Whoever has it can run the tunnel, so keep it to yourself.
2. On the server:

   ```sh
   curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
   echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
   apt-get update && apt-get install -y cloudflared
   cloudflared service install TOKEN
   ```

3. In the tunnel, add a route, **Published application**, with the address of the site and the service `http://localhost:3000`.

If a record with that name exists, Cloudflare refuses the route until the record is changed or deleted.

## Backups

`/etc/cron.daily/vachana-backup` keeps two weeks in `/srv/backups`. SQLite may be copied while the site is running, but only with its own command, as that script does. A plain `cp` can miss the latest edits.

Copy `/srv/backups` to another machine as well, and try a backup now and then with `DATABASE=... npm start`. The backup holds email addresses, password fingerprints and donor details, so protect it like the site itself. With MySQL or MariaDB, use `mysqldump --single-transaction`.

## Switching from the Rails site

1. Try the site at its test address. It holds real accounts, so protect that address with Cloudflare Access until the switch.
2. Fill in `ANALYTICS_ID`, `AMAZON_TAG`, `SMTP_URL` and `RAZORPAY_WEBHOOK_SECRET` in `/etc/vachana.env`, and run `restart.sh`. Send yourself a password link.
3. Find out how Google Search Console proves ownership today, and keep that method working. See [Search engines](search-engines.md).
4. On the day, ask editors to stop. Load the final data.
5. Run `go-live.sh vachana.sanchaya.net`.
6. In Cloudflare, note what the record of `vachana.sanchaya.net` holds today. Change it to a CNAME to `TUNNEL-ID.cfargotunnel.com`, proxied, and add the address as a route of the tunnel. It takes effect within minutes.
7. In Razorpay, point the webhook for `payment.captured` to `/donations/webhook`, and make a small test payment.
8. Submit the new sitemap in Search Console.

Going back means putting the old record back in Cloudflare. Edits made on the new site in between would have to be entered again.
