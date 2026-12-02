-- Conversations between a traveller and a provider (host, guide or tour company), each reading in their own language.

-- The language a provider reads and writes messages in.
ALTER TABLE hosts ADD COLUMN chat_lang TEXT NOT NULL DEFAULT 'uz';

CREATE TABLE conversations (
  id              TEXT PRIMARY KEY,
  host_id         TEXT NOT NULL REFERENCES hosts(id) ON DELETE CASCADE,
  guest_name      TEXT NOT NULL CHECK (char_length(guest_name) BETWEEN 1 AND 80),
  guest_email     TEXT NOT NULL,
  guest_lang      TEXT NOT NULL,
  listing_id      TEXT REFERENCES listings(id) ON DELETE SET NULL,
  site_id         TEXT,
  date            DATE,
  guests          INT CHECK (guests IS NULL OR guests BETWEEN 1 AND 300),
  host_read_at    TIMESTAMPTZ,
  guest_read_at   TIMESTAMPTZ,
  host_mailed_at  TIMESTAMPTZ,
  guest_mailed_at TIMESTAMPTZ,
  blocked_at      TIMESTAMPTZ,                       -- the provider stopped this conversation
  last_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX conversations_host ON conversations(host_id, last_at DESC);
CREATE INDEX conversations_guest ON conversations(lower(guest_email), last_at DESC);

-- The traveller's secret links to a conversation (from the page, an e-mail, a signed-in device); only hashes are kept.
CREATE TABLE chat_tokens (
  token_hash      BYTEA PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_tokens_conversation ON chat_tokens(conversation_id);

CREATE TABLE chat_messages (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender          TEXT NOT NULL CHECK (sender IN ('guest','host')),
  text            TEXT NOT NULL,                     -- as written, with contacts already hidden
  lang            TEXT NOT NULL,
  code            TEXT,                              -- a ready phrase: exact in every language, no AI needed
  translations    JSONB NOT NULL DEFAULT '{}',       -- { lang: text }, filled as readers need them
  flags           TEXT[] NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX chat_messages_conversation ON chat_messages(conversation_id, id);

-- A request from an advertisement opens a conversation.
ALTER TABLE leads ADD COLUMN conversation_id TEXT REFERENCES conversations(id) ON DELETE SET NULL;
