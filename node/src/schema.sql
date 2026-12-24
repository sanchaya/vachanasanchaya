-- One schema for SQLite and for MySQL or MariaDB. Table and column names follow the Rails application.
-- In every literature `vachanas` holds the texts and `vachanakaaras` their authors.
CREATE TABLE IF NOT EXISTS vachanakaaras (
  id INTEGER PRIMARY KEY, name VARCHAR(255), ankitha_naama TEXT, time_period TEXT, vachana_found INTEGER,
  sex INTEGER, information TEXT, parents TEXT, spouse TEXT, birth_place TEXT,
  reference_book_id INTEGER, slug_name TEXT, slug TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_vachanakaaras_name ON vachanakaaras(name);

CREATE TABLE IF NOT EXISTS vachanas (
  id INTEGER PRIMARY KEY, vachanaid INTEGER, name TEXT, vachana TEXT, vachanakaara_id INTEGER,
  reviewed INTEGER DEFAULT 0, meaning TEXT, vachana_first_letter VARCHAR(8),
  -- For longer works: the book, its chapter and the place of the text in it. Empty for vachanas.
  book_id INTEGER, section VARCHAR(255), position INTEGER,
  -- For a text added from a printed book: the book, the page as printed, and the address of the scanned page.
  source_book_id INTEGER, source_page VARCHAR(20), source_url TEXT,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_vachanas_letter ON vachanas(vachana_first_letter, substr(vachana, 1, 40), id);
CREATE INDEX IF NOT EXISTS ix_vachanas_number ON vachanas(vachanaid);
CREATE INDEX IF NOT EXISTS ix_vachanas_poet ON vachanas(vachanakaara_id, vachana_first_letter);
CREATE INDEX IF NOT EXISTS ix_vachanas_next ON vachanas(vachanakaara_id, id);

CREATE TABLE IF NOT EXISTS glossaries (
  id INTEGER PRIMARY KEY, word VARCHAR(255), meanings TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_glossaries_word ON glossaries(word);

CREATE TABLE IF NOT EXISTS word_lists (
  id INTEGER PRIMARY KEY, name VARCHAR(255), exact_search_count INTEGER DEFAULT 0, like_search_count INTEGER DEFAULT 0,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_word_lists_name ON word_lists(name);

CREATE TABLE IF NOT EXISTS daily_vachanas (
  id INTEGER PRIMARY KEY, vachana_id INTEGER, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE IF NOT EXISTS reference_books (
  id INTEGER PRIMARY KEY, book_name TEXT, book_volume TEXT, publisher TEXT, author TEXT, published_year TEXT,
  isbn TEXT, language TEXT, reference_type TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Books about the literature, to read or to buy. Not in the Rails schema. buy_urls: store addresses, separated by spaces or lines.
-- list_key: how an imported list names the book. kept: the columns an administrator has set, which an import leaves alone.
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY, title TEXT, author TEXT, publisher TEXT, published_year TEXT, language TEXT, isbn TEXT,
  read_url TEXT, cover_url TEXT, buy_urls TEXT,
  category VARCHAR(40), hidden INTEGER, list_key TEXT, kept TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE IF NOT EXISTS static_pages (
  id INTEGER PRIMARY KEY, slug VARCHAR(100), title TEXT, body TEXT, locale VARCHAR(10),
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL, UNIQUE (slug, locale));

CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY, name TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email VARCHAR(255) NOT NULL UNIQUE, encrypted_password TEXT NOT NULL,
  reset_password_token VARCHAR(100) UNIQUE, reset_password_sent_at DATETIME, remember_created_at DATETIME,
  sign_in_count INTEGER DEFAULT 0, current_sign_in_at DATETIME, last_sign_in_at DATETIME,
  current_sign_in_ip TEXT, last_sign_in_ip TEXT, user_role TEXT, role_id INTEGER, name TEXT,
  -- active, pending (asked for an account) or suspended. Not in the Rails schema.
  status VARCHAR(20) NOT NULL DEFAULT 'active', about TEXT,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE IF NOT EXISTS user_vachanakaaras (
  id INTEGER PRIMARY KEY, vachanakaara_id INTEGER, user_id INTEGER,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_user_vachanakaaras ON user_vachanakaaras(user_id, vachanakaara_id);

CREATE TABLE IF NOT EXISTS review_vachanas (
  id INTEGER PRIMARY KEY, vachana_id INTEGER, reviewer_id INTEGER, published INTEGER, publisher_id INTEGER,
  review_vachana TEXT, review_vachanaid INTEGER, review_name TEXT, reviewed INTEGER,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_review_vachanas_vachana ON review_vachanas(vachana_id);
CREATE INDEX IF NOT EXISTS ix_review_vachanas_reviewer ON review_vachanas(reviewer_id);
CREATE TABLE IF NOT EXISTS review_comments (
  id INTEGER PRIMARY KEY, review_vachana_id INTEGER, comment TEXT, user_id INTEGER,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_review_comments ON review_comments(review_vachana_id);
CREATE TABLE IF NOT EXISTS old_vachanas (
  id INTEGER PRIMARY KEY, vachana_id INTEGER, old_vachana TEXT, old_vachanaid INTEGER, old_name TEXT,
  reviewer_id INTEGER, publisher_id INTEGER, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);

CREATE TABLE IF NOT EXISTS user_feedbacks (
  id INTEGER PRIMARY KEY, feedbackable_id INTEGER, feedbackable_type TEXT, user_id INTEGER,
  comment TEXT NOT NULL, status VARCHAR(20) DEFAULT 'pending', ip_address TEXT, user_agent TEXT, name TEXT, email TEXT,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_user_feedbacks_status ON user_feedbacks(status);
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY, trackable_id INTEGER, trackable_type TEXT, owner_id INTEGER, owner_type TEXT,
  `key` VARCHAR(100), parameters TEXT, recipient_id INTEGER, recipient_type TEXT,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE TABLE IF NOT EXISTS donations (
  id INTEGER PRIMARY KEY, donor_name TEXT, donor_email TEXT, payment_id VARCHAR(100), razorpay_order_id TEXT,
  amount DECIMAL(10,2), currency VARCHAR(10) DEFAULT 'INR', status VARCHAR(20) DEFAULT 'pending', notes TEXT, paid_at DATETIME,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_donations_payment ON donations(payment_id);
CREATE TABLE IF NOT EXISTS donation_reminders (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL, phone TEXT, source VARCHAR(50) DEFAULT 'popup',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);

-- Notes on passages, in place of Hypothesis. start_at and end_at count characters of the vachana;
-- quote, prefix and suffix find the passage again after the text is corrected.
CREATE TABLE IF NOT EXISTS annotations (
  id INTEGER PRIMARY KEY, vachana_id INTEGER NOT NULL, user_id INTEGER NOT NULL,
  start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, quote TEXT NOT NULL, prefix TEXT, suffix TEXT,
  body TEXT NOT NULL, visibility VARCHAR(20) NOT NULL DEFAULT 'private', status VARCHAR(20) NOT NULL DEFAULT 'approved',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_annotations_vachana ON annotations(vachana_id);
CREATE INDEX IF NOT EXISTS ix_annotations_user ON annotations(user_id);

-- Counters that tell every running copy of the app that the content changed.
CREATE TABLE IF NOT EXISTS meta (name VARCHAR(50) PRIMARY KEY, value INTEGER NOT NULL);

-- Optional word meanings, filled by scripts/import-dictionary.js.
CREATE TABLE IF NOT EXISTS dictionary (
  id INTEGER PRIMARY KEY, word VARCHAR(255) NOT NULL, meaning TEXT NOT NULL, source VARCHAR(50) NOT NULL, page INTEGER);
CREATE INDEX IF NOT EXISTS ix_dictionary_word ON dictionary(word);
CREATE INDEX IF NOT EXISTS ix_vachanas_book ON vachanas(book_id, position);

-- What readers send in, and what the site shows of it. Nothing with status 'pending' or 'declined' is ever public,
-- and no email address is. text: the whole vachana as the reader would have it, empty when only the comment matters.
CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY, vachana_id INTEGER NOT NULL, old_text TEXT, text TEXT, source TEXT, comment TEXT,
  name VARCHAR(120), affiliation VARCHAR(200), email VARCHAR(200), credit INTEGER NOT NULL DEFAULT 0, user_id INTEGER,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', reviewer_id INTEGER, reviewed_at DATETIME,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
CREATE INDEX IF NOT EXISTS ix_suggestions_vachana ON suggestions(vachana_id, status);
CREATE INDEX IF NOT EXISTS ix_suggestions_status ON suggestions(status);
CREATE TABLE IF NOT EXISTS reading_lists (
  id INTEGER PRIMARY KEY, title VARCHAR(250), note TEXT, vachana_ids TEXT, name VARCHAR(120), affiliation VARCHAR(200),
  email VARCHAR(200), credit INTEGER NOT NULL DEFAULT 0, status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- What a word means, from readers. note: how they know it, for the reviewers.
CREATE TABLE IF NOT EXISTS word_meanings (
  id INTEGER PRIMARY KEY, word VARCHAR(100) NOT NULL, meaning TEXT NOT NULL, note TEXT, name VARCHAR(120), affiliation VARCHAR(200),
  email VARCHAR(200), credit INTEGER NOT NULL DEFAULT 0, status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- week: any day of the week in which the word is shown, as 2026-12-21.
CREATE TABLE IF NOT EXISTS weekly_words (
  id INTEGER PRIMARY KEY, week VARCHAR(10), word VARCHAR(100), note TEXT, note_en TEXT,
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Words of praise and partner institutions. permission: who allowed it and when, for the administrators.
CREATE TABLE IF NOT EXISTS voices (
  id INTEGER PRIMARY KEY, kind VARCHAR(20), name TEXT, name_en TEXT, role TEXT, role_en TEXT, text TEXT, text_en TEXT,
  url TEXT, logo_url TEXT, permission TEXT, position INTEGER, status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Requests to take something off the site. decision: what was done and why, for the administrators.
CREATE TABLE IF NOT EXISTS removal_requests (
  id INTEGER PRIMARY KEY, item TEXT, reason VARCHAR(20), details TEXT, name VARCHAR(120), email VARCHAR(200), decision TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Theses about the literature or related to it. topics: names of vachanakaaras and subjects, separated by commas.
-- about: 1 when it is the subject, 0 when the subject is a related one. uses: how often the scanned text has the word for a vachana.
CREATE TABLE IF NOT EXISTS theses (
  id INTEGER PRIMARY KEY, title TEXT, title_en TEXT, author TEXT, degree VARCHAR(20), university TEXT, published_year VARCHAR(10),
  topics TEXT, about INTEGER NOT NULL DEFAULT 1, uses INTEGER, read_url TEXT, created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Research that used the site.
CREATE TABLE IF NOT EXISTS citing_works (
  id INTEGER PRIMARY KEY, title TEXT, authors TEXT, venue TEXT, published_year TEXT, url TEXT, note TEXT, note_en TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending', created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
-- Answers of a scholar about whose vachana it is. question: its number in sites/vachana-names.json. The last answer counts.
CREATE TABLE IF NOT EXISTS name_answers (
  id INTEGER PRIMARY KEY, question INTEGER NOT NULL, answer TEXT NOT NULL, note TEXT, status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL);
