-- Promo videos (the content studio). A video is made in the provider's own browser; only one that the provider
-- chooses to show on an offer is stored, one per language, so each traveller sees the one in their language.
CREATE TABLE promo_videos (
  listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  lang       TEXT NOT NULL,
  file       TEXT NOT NULL UNIQUE,
  w          INTEGER NOT NULL,
  h          INTEGER NOT NULL,
  seconds    INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, lang)
);
-- Hotels are providers too: they market themselves and can sell visits.
ALTER TABLE hosts DROP CONSTRAINT hosts_type_check, ADD CONSTRAINT hosts_type_check CHECK (type IN ('artisan','guesthouse','hotel','operator','provider','guide','agency'));
