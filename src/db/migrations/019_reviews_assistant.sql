-- Richer reviews: three detail ratings, guests' photos, a public reply from the provider, translations for readers,
-- and a short summary of what guests say, kept per offer.
ALTER TABLE reviews
  ADD COLUMN aspects JSONB NOT NULL DEFAULT '{}',          -- { host, value, accuracy }: 1..5 each, all optional
  ADD COLUMN photos JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN translations JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN reply TEXT CHECK (reply IS NULL OR char_length(reply) <= 600),
  ADD COLUMN reply_lang TEXT,
  ADD COLUMN reply_translations JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN reply_at TIMESTAMPTZ;

ALTER TABLE listings
  ADD COLUMN review_summary JSONB NOT NULL DEFAULT '{}',  -- { lang: text }
  ADD COLUMN summary_reviews INT NOT NULL DEFAULT 0;        -- how many reviews it was made from

-- What travellers asked the trip assistant: counts only, for demand insight; no text that could identify anyone.
CREATE TABLE assistant_daily (
  day             DATE NOT NULL,
  engine          TEXT NOT NULL,
  plans           INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, engine)
);
