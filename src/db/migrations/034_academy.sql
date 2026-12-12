-- The host academy: short lessons with a test. A lesson counts once every question is answered correctly.
-- `trained_at` is set when the last lesson is passed and stays, even if a lesson is added later.
CREATE TABLE host_lessons (
  host_id   TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  lesson    TEXT NOT NULL,
  tries     INTEGER NOT NULL DEFAULT 0,
  passed_at TIMESTAMPTZ,
  PRIMARY KEY (host_id, lesson)
);
ALTER TABLE hosts ADD COLUMN trained_at TIMESTAMPTZ;
