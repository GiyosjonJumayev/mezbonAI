-- Fraud protection: fresh sign-in for changes that decide where money and codes go, a hold on a new bank account,
-- contact and payment details kept out of messages, and reports of scams from both sides of a booking.

-- A session is "fresh" for a few minutes after a real sign-in or a new confirmation (passkey, e-mail code, backup key).
ALTER TABLE sessions ADD COLUMN fresh_until TIMESTAMPTZ;

ALTER TABLE login_codes DROP CONSTRAINT login_codes_purpose_check;
ALTER TABLE login_codes ADD CONSTRAINT login_codes_purpose_check CHECK (purpose IN ('login','verify','reauth'));

-- No payout goes to an account for BANK_HOLD_HOURS after it was set or changed.
ALTER TABLE hosts ADD COLUMN bank_changed_at TIMESTAMPTZ;
UPDATE hosts SET bank_changed_at = now() - interval '30 days' WHERE bank_account IS NOT NULL;

-- What was found and hidden in a message: card, account, phone, email, link, handle, offsite.
ALTER TABLE messages ADD COLUMN flags TEXT[] NOT NULL DEFAULT '{}';
CREATE INDEX messages_flagged ON messages(created_at) WHERE flags <> '{}';

-- A guest or a provider can report the other side of a booking, e.g. a request to pay outside the platform.
ALTER TABLE reports DROP CONSTRAINT reports_reason_check;
ALTER TABLE reports ADD CONSTRAINT reports_reason_check CHECK (reason IN ('unsafe','false','offensive','scam','other'));
ALTER TABLE reports ADD COLUMN booking_id TEXT REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN reporter TEXT NOT NULL DEFAULT 'visitor' CHECK (reporter IN ('visitor','guest','host'));
CREATE UNIQUE INDEX reports_one_per_booking ON reports(booking_id, reporter) WHERE booking_id IS NOT NULL AND resolved_at IS NULL;
