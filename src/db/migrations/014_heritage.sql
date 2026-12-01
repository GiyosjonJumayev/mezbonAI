-- Historic sites: AI translations of the hand-written texts, made once per language and kept.
CREATE TABLE heritage_i18n (
  site_id TEXT NOT NULL,
  lang TEXT NOT NULL,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (site_id, lang)
);

