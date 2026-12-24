import { randomBytes } from 'node:crypto';

const env = process.env;
const production = env.NODE_ENV === 'production';
if (production && (env.SECRET_KEY ?? '').length < 32) {
  throw new Error('Set SECRET_KEY to at least 32 random characters, for example from: openssl rand -hex 32');
}

export const config = {
  production,
  host: env.HOST ?? '127.0.0.1',
  port: Number(env.PORT ?? 3000),
  site: env.SITE || 'vachana',
  // A SQLite file, or mysql://user:password@host/name for MySQL or MariaDB.
  database: env.DATABASE ?? `data/${env.SITE || 'vachana'}.sqlite3`,
  secret: env.SECRET_KEY || randomBytes(32).toString('hex'),
  siteUrl: (env.SITE_URL ?? 'https://vachana.sanchaya.net').replace(/\/$/, ''),
  // Only these proxies may set X-Forwarded-For.
  trustProxy: env.TRUST_PROXY ?? 'loopback',
  smtpUrl: env.SMTP_URL ?? 'smtp://localhost:25',
  mailFrom: env.MAIL_FROM ?? 'info@sanchaya.net',
  razorpayWebhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
  // For a test address: search engines are asked not to list any page.
  noindex: env.NOINDEX === '1' || env.PREVIEW === '1',
  // For showing the site to anyone before it opens: no accounts, messages or donations.
  preview: env.PREVIEW === '1',
  // A separate SQLite file for what readers send in. Without it, suggestions go into the database itself.
  inbox: env.INBOX ?? '',
  // The code from Google Search Console, when ownership is proved by a tag on the page.
  googleVerification: env.GOOGLE_SITE_VERIFICATION ?? '',
  analyticsId: env.ANALYTICS_ID ?? '',
  // A spreadsheet file (CSV) for readers' feedback, outside the database. Without it there is no feedback page.
  feedbackFile: env.FEEDBACK_FILE ?? '',
  // The Amazon.in Associates tag of this site, added to its links to that store.
  amazonTag: env.AMAZON_TAG ?? '',
};
