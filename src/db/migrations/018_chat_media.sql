-- Photos, videos and places in conversations.
ALTER TABLE chat_messages
  ADD COLUMN kind TEXT NOT NULL DEFAULT 'text' CHECK (kind IN ('text','media','location')),
  ADD COLUMN media JSONB NOT NULL DEFAULT '[]',           -- [{ type: image|video, file, poster, w, h, duration }]
  ADD COLUMN lat DOUBLE PRECISION CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  ADD COLUMN lng DOUBLE PRECISION CHECK (lng IS NULL OR lng BETWEEN -180 AND 180),
  ADD CONSTRAINT chat_point_is_complete CHECK ((lat IS NULL) = (lng IS NULL));

-- A file uploaded into one conversation can be used in one message of that conversation only.
CREATE TABLE chat_uploads (
  file            TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('image','video')),
  bytes           INT NOT NULL,
  used            BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_uploads_conversation ON chat_uploads(conversation_id);
