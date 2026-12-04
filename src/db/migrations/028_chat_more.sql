-- Chat for booked guests, booking offers in the chat, and saved replies for providers.

-- A conversation can belong to a booking, so a guest who booked and the provider talk in the same rich chat
-- (photos, places, translation). A guest who booked without an e-mail reaches it through the booking's own link.
ALTER TABLE conversations ADD COLUMN booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE conversations ALTER COLUMN guest_email DROP NOT NULL;
ALTER TABLE conversations ADD CONSTRAINT conversation_reachable CHECK (guest_email IS NOT NULL OR booking_id IS NOT NULL);
CREATE INDEX conversations_booking ON conversations(booking_id) WHERE booking_id IS NOT NULL;

-- A provider can send a ready-to-book offer: one of their offers at a date, time and group size. The price is never
-- typed: the page shows what booking it costs at that moment.
ALTER TABLE chat_messages DROP CONSTRAINT chat_messages_kind_check;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_kind_check CHECK (kind IN ('text','media','location','offer'));
ALTER TABLE chat_messages ADD COLUMN offer JSONB;   -- { listing_id, date, time, guests }

-- Answers a provider writes often, in their own language; they are translated like any message when sent.
CREATE TABLE host_replies (
  id         TEXT PRIMARY KEY,
  host_id    TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 60),
  text       TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX host_replies_host ON host_replies(host_id, created_at);
