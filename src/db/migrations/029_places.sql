-- Places to visit: AI translations of the hand-written texts (uz, en, ru), made once per language and kept.
CREATE TABLE place_i18n (
  place_id   TEXT NOT NULL,
  lang       TEXT NOT NULL,
  data       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (place_id, lang)
);
