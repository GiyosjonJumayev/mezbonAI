-- Places the administration changes: edits to the built-in guide, new places, photos and how many people look at each.

-- One row per place the administration touched. For a built-in place `data` holds the changed fields;
-- for a new place (`custom`) it holds the whole place: region, kind, geo, years and texts in uz/en/ru.
CREATE TABLE place_admin (
  id         TEXT PRIMARY KEY,
  custom     BOOLEAN NOT NULL DEFAULT false,
  hidden     BOOLEAN NOT NULL DEFAULT false,
  data       JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Photos uploaded by the administration, shown before the Wikimedia photo, in `position` order.
CREATE TABLE place_photos (
  id         TEXT PRIMARY KEY,
  place_id   TEXT NOT NULL,
  file       TEXT NOT NULL,
  credit     TEXT CHECK (credit IS NULL OR char_length(credit) <= 120),
  position   INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX place_photos_place ON place_photos(place_id, position);

-- Visitors to each place's page: one per visitor, place and day. No personal data is kept.
CREATE TABLE place_daily (
  day      DATE NOT NULL,
  place_id TEXT NOT NULL,
  visitors INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, place_id)
);
