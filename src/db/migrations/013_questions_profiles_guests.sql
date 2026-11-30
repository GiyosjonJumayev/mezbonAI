-- Questions before booking, provider profiles, and guests who sign in to see their bookings on any device.

CREATE TABLE questions (
  id              TEXT PRIMARY KEY,
  listing_id      TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL,
  lang            TEXT NOT NULL,
  -- What the guest wrote, with contacts hidden, and its Uzbek translation for the provider
  text            TEXT NOT NULL,
  translated      TEXT NOT NULL,
  answer          TEXT,
  answer_translated TEXT,
  answered_at     TIMESTAMPTZ,
  flags           TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX questions_listing ON questions(listing_id, answered_at);

-- Who the provider is: a photo, a short story in Uzbek with its translations, and the languages spoken.
ALTER TABLE hosts ADD COLUMN bio TEXT, ADD COLUMN bio_i18n JSONB NOT NULL DEFAULT '{}', ADD COLUMN languages JSONB NOT NULL DEFAULT '[]', ADD COLUMN avatar TEXT;

-- Guests have no password and no account until they sign in with a code; then their bookings follow them.
CREATE TABLE guest_codes (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email           TEXT NOT NULL,
  code_hash       BYTEA NOT NULL,
  attempts        INTEGER NOT NULL DEFAULT 0,
  expires_at      TIMESTAMPTZ NOT NULL
);
CREATE INDEX guest_codes_email ON guest_codes(lower(email));
CREATE TABLE guest_sessions (
  token_hash      BYTEA PRIMARY KEY,
  email           TEXT NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL
);
CREATE TABLE guest_saved (
  email           TEXT NOT NULL,
  listing_id      TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (email, listing_id)
);
