-- Entry tickets for historic sites, and transfers between places.
ALTER TABLE listings
  ADD COLUMN site_id TEXT,                                                   -- a ticket or tour for this historic site
  ADD COLUMN unit TEXT NOT NULL DEFAULT 'person' CHECK (unit IN ('person','vehicle')), -- what one "place" is: a person, or a car with a driver
  ADD COLUMN seats INT CHECK (seats IS NULL OR seats BETWEEN 1 AND 60),     -- passengers per vehicle
  ADD COLUMN route JSONB;                                                    -- { from, to, from_region, to_region } for a transfer
CREATE INDEX listings_site ON listings(site_id) WHERE site_id IS NOT NULL;

-- What a booking needs besides people and time: passengers, a pickup address, a flight, a note.
ALTER TABLE bookings ADD COLUMN details JSONB NOT NULL DEFAULT '{}';
