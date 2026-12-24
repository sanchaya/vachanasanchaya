# Vachana Sanchaya

The website for reading, searching and studying Vachana Sahitya, rebuilt for Node.js. One process replaces Rails, Solr and Memcached. The same code can run other literatures, each with its own settings file and its own database.

The Rails app in the rest of this repository is unchanged.

## Start it on your computer

You need Node.js 22.16 or newer.

```sh
cd node
npm install
npm run build
npm run import -- mysql://user:password@localhost/vachana data/vachana.sqlite3
npm start
```

Open http://127.0.0.1:3000. The import only reads the old database, and prints how many rows of each table it copied. Everyone keeps their account and password.

The links in the pages use `SITE_URL`, and the site redirects to it when it is opened as `www` or without encryption. Behind a proxy, set it to the public address.

To begin without an old database, run `npm run create-admin -- "Name" name@example.org`. It prints a link where that person chooses a password.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` | Prepares styles, scripts and fonts. Run it after changing anything in `assets/`. |
| `npm start` | Starts the site. |
| `npm run import -- FROM TO` | Copies a database into a new one. Each side is a SQLite file or a `mysql://` address. |
| `npm run create-admin -- "Name" EMAIL` | Makes an administrator. |
| `npm run import-dictionary -- FOLDER DATABASE` | Adds word meanings from Kittel's dictionary, from the `texts/lex` folder of the classical-kannada repository. |
| `npm run import-alar -- FILE DATABASE` | Adds word meanings from Alar, V. Krishna's Kannada-English dictionary, from its file [alar.yml](https://github.com/alar-dict/data). |
| `npm test` | Runs the tests on made-up texts. |
| `node bench/load.js` | Runs the load test. See [Databases](docs/databases.md). |

## Settings

All settings are environment variables.

| Name | Default | Meaning |
| --- | --- | --- |
| `NODE_ENV` | | Set it to `production` on a server. |
| `SECRET_KEY` | | Required in production, at least 32 random characters. Signs people in. Changing it signs everyone out. |
| `SITE_URL` | `https://vachana.sanchaya.net` | The one public address of the site. |
| `SITE` | `vachana` | Which file in `sites/` to use. |
| `DATABASE` | `data/<site>.sqlite3` | A SQLite file, or `mysql://user:password@host/name`. |
| `DATABASE_CONNECTIONS` | `10` | Connections for each process, on MySQL or MariaDB. |
| `HOST`, `PORT` | `127.0.0.1`, `3000` | Where the app listens. |
| `PROCESSES` | `1` | Copies of the app that share the port. Use up to one for each processor core. |
| `TRUST_PROXY` | `loopback` | Proxies that may say who the visitor is. |
| `SMTP_URL`, `MAIL_FROM` | `smtp://localhost:25`, `info@sanchaya.net` | For password links. |
| `RAZORPAY_WEBHOOK_SECRET` | | Without it, donations stay "pending". |
| `GOOGLE_SITE_VERIFICATION` | | The code for Google Search Console, if ownership is proved by a tag. |
| `AMAZON_TAG` | | The Amazon.in Associates tag of this site. Added to every link to amazon.in on the books page, with the notice Amazon asks for. |
| `ANALYTICS_ID` | | Google Analytics id. The old site used `G-VME3PFV3ZW`. Off when empty. |
| `NOINDEX` | | `1` asks search engines not to list any page. Use it on a test address, never on the real one. |
| `PREVIEW` | | `1` for a copy that anyone may look at: as `NOINDEX`, and without accounts or messages. The donation page works, so a donation there is real. |
| `FEEDBACK_FILE` | | Turns on the page `/feedback` and names the CSV file that its answers are added to. Keep it outside the folder of the app and back it up. |
| `INBOX` | | A small SQLite file for corrections and reading lists that visitors send. Use it with `PREVIEW`, whose database is replaced now and then. Without it they go into the database itself, where reviewers see them. |
| `LOG_LEVEL` | `warn` | `info` logs every request. |

## Read more

- [Deployment](docs/deployment.md): the server, backups, and the switch from the old site
- [Databases](docs/databases.md): SQLite, MySQL and MariaDB, editing at the same time, load test results
- [Search engines](docs/search-engines.md): what is in place and what to do at launch
- [Another literature](docs/new-literature.md): running Dasa, Ranna and others on the same code
- [Administrator's guide](docs/admin-guide.md): people, texts, review, data quality
- [Research guide](docs/research-guide.md): what each tool measures, and how
- [Architecture](docs/architecture.md): how the code is organised and why
