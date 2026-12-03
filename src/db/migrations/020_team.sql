-- A provider's team: managers who run the business with them, and guides who lead the visits assigned to them.
CREATE TABLE team_members (
  id              TEXT PRIMARY KEY,
  host_id         TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  name            TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  email           TEXT NOT NULL,
  role            TEXT NOT NULL CHECK (role IN ('manager','guide')),
  link_hash       BYTEA UNIQUE,                       -- an invitation or sign-in link; only its hash is kept
  link_expires    TIMESTAMPTZ,
  joined_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX team_members_email ON team_members(host_id, lower(email));
CREATE INDEX team_members_login ON team_members(lower(email));

-- A session of a team member signs in to the provider's cabinet with that member's role.
ALTER TABLE sessions ADD COLUMN member_id TEXT REFERENCES team_members(id) ON DELETE CASCADE;

-- Who leads a booking.
ALTER TABLE bookings ADD COLUMN assigned_to TEXT REFERENCES team_members(id) ON DELETE SET NULL;
