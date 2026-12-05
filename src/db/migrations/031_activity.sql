-- Who uses the platform each day, for the administrator's dashboard: visitors to the site, signed-in travellers,
-- providers and agencies. One row per person, group and day. `actor` is a keyed hash (HMAC with a secret kept in
-- `settings`), never an e-mail, IP address or account id, and rows older than 400 days are deleted.
CREATE TABLE activity (
  day      DATE NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('visitor','guest','host','agency')),
  actor    TEXT NOT NULL,
  PRIMARY KEY (day, audience, actor)
);
CREATE INDEX activity_audience_day ON activity(audience, day);
