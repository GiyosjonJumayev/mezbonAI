-- Overnight stays and the registration of foreign guests at their place of stay (E-mehmon).
-- An offer can include nights at the provider's home; a booking keeps the number it was sold with.
ALTER TABLE listings ADD COLUMN nights SMALLINT NOT NULL DEFAULT 0 CHECK (nights BETWEEN 0 AND 30);
ALTER TABLE bookings ADD COLUMN nights SMALLINT NOT NULL DEFAULT 0;

-- What the provider needs to register the guests: passport details, sealed with AES-256-GCM (`sealed`), readable
-- only by the provider of that booking and never by the dashboard. The details are wiped some days after departure;
-- the row stays, without them, so the provider and the administrator can see that registration was done in time.
-- `countries` keeps only the citizenships (ISO 3166 codes) for statistics; `reminded` says which reminders went out.
CREATE TABLE stays (
  booking_id    TEXT PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
  sealed        TEXT,
  people        SMALLINT NOT NULL DEFAULT 0,
  foreigners    SMALLINT NOT NULL DEFAULT 0,
  countries     TEXT[] NOT NULL DEFAULT '{}',
  given_at      TIMESTAMPTZ,
  registered_at TIMESTAMPTZ,
  reg_no        TEXT,
  reminded      TEXT[] NOT NULL DEFAULT '{}',
  wiped_at      TIMESTAMPTZ
);
CREATE INDEX stays_open ON stays(registered_at) WHERE registered_at IS NULL;
