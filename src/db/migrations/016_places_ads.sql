-- Where providers are, guides and tour companies, and paid advertising.

-- Two more kinds of provider: licensed guides and tour companies.
ALTER TABLE hosts DROP CONSTRAINT hosts_type_check, ADD CONSTRAINT hosts_type_check CHECK (type IN ('artisan','guesthouse','operator','provider','guide','agency'));

-- The public place of a provider. A home is shown only as an area until a guest books; an office can be exact.
ALTER TABLE hosts
  ADD COLUMN address TEXT CHECK (char_length(address) <= 200),
  ADD COLUMN region TEXT,
  ADD COLUMN lat DOUBLE PRECISION CHECK (lat BETWEEN 37 AND 46),
  ADD COLUMN lng DOUBLE PRECISION CHECK (lng BETWEEN 55 AND 74),
  ADD COLUMN exact_public BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT host_point_is_complete CHECK ((lat IS NULL) = (lng IS NULL)),
  -- A guide's licence or a company's registration number; an administrator marks it checked.
  ADD COLUMN licence_no TEXT CHECK (char_length(licence_no) <= 40),
  ADD COLUMN licence_checked_at TIMESTAMPTZ,
  -- Which historic sites and regions a guide or company works at, and a price from, per day.
  ADD COLUMN sites JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN regions JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN day_rate_uzs BIGINT CHECK (day_rate_uzs IS NULL OR day_rate_uzs BETWEEN 10000 AND 100000000),
  -- The free trial of advertising is given once.
  ADD COLUMN ad_trial_at TIMESTAMPTZ,
  -- The public profile: since when, what is offered at what price, photos, and contacts a provider chose to publish.
  ADD COLUMN experience_since INT CHECK (experience_since IS NULL OR experience_since BETWEEN 1950 AND 2100),
  ADD COLUMN services JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN photos JSONB NOT NULL DEFAULT '[]',
  -- public_phone is published; the private phone column stays for the platform.
  ADD COLUMN public_phone TEXT CHECK (public_phone IS NULL OR public_phone ~ '^\+998[0-9]{9}$'),
  ADD COLUMN telegram TEXT CHECK (telegram IS NULL OR telegram ~ '^[A-Za-z][A-Za-z0-9_]{4,31}$'),
  ADD COLUMN website TEXT CHECK (website IS NULL OR (website ~ '^https://' AND char_length(website) <= 200)),
  ADD COLUMN contacts_public BOOLEAN NOT NULL DEFAULT false;

-- How a profile is used, per day: opened, contacts shown. Messages and bookings are counted from their own tables.
CREATE TABLE profile_daily (
  day             DATE NOT NULL,
  host_id         TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  views           INT NOT NULL DEFAULT 0,
  reveals         INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, host_id)
);

-- One advertisement per provider. It is shown while `until` is in the future, it is not paused and an administrator has not stopped it.
CREATE TABLE ads (
  id              TEXT PRIMARY KEY,
  host_id         TEXT NOT NULL UNIQUE REFERENCES hosts(id) ON DELETE CASCADE,
  headline        TEXT NOT NULL CHECK (char_length(headline) BETWEEN 3 AND 70),
  text            TEXT NOT NULL CHECK (char_length(text) BETWEEN 10 AND 400),
  i18n            JSONB NOT NULL DEFAULT '{}',
  sites           JSONB NOT NULL DEFAULT '[]',
  regions         JSONB NOT NULL DEFAULT '[]',
  paused          BOOLEAN NOT NULL DEFAULT false,
  until           TIMESTAMPTZ,
  stopped_at      TIMESTAMPTZ,
  stop_reason     TEXT,
  reminded_until  TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ads_live ON ads(until) WHERE stopped_at IS NULL AND NOT paused;

-- What an advertiser gets for the money: counts per day, nothing about the visitor.
CREATE TABLE ad_daily (
  day             DATE NOT NULL,
  ad_id           TEXT NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
  shown           INT NOT NULL DEFAULT 0,
  clicks          INT NOT NULL DEFAULT 0,
  leads           INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ad_id)
);

-- A traveller asks an advertiser for a guide, a tour or a visit. Contacts are hidden; the answer goes by e-mail.
CREATE TABLE leads (
  id              TEXT PRIMARY KEY,
  host_id         TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  lang            TEXT NOT NULL,
  date            DATE,
  guests          INT CHECK (guests IS NULL OR guests BETWEEN 1 AND 300),
  site_id         TEXT,
  text            TEXT NOT NULL,
  translated      TEXT NOT NULL,
  flags           TEXT[] NOT NULL DEFAULT '{}',
  answer          TEXT,
  answer_translated TEXT,
  answered_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX leads_host ON leads(host_id, created_at DESC);

ALTER TABLE payments DROP CONSTRAINT payments_kind_check, ADD CONSTRAINT payments_kind_check CHECK (kind IN ('booking','plan','trip','boost','voucher','ad'));
