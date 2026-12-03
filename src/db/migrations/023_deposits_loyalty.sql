-- A deposit now and the rest on the day; credit for travellers who come back; booking news by WhatsApp.

-- The provider may let travellers pay a part online and the rest in person, on the day.
ALTER TABLE listings ADD COLUMN deposit_pct INT CHECK (deposit_pct IN (20, 30, 50));
-- What the provider collects in person; set when a deposit payment succeeds.
ALTER TABLE bookings ADD COLUMN onsite_uzs BIGINT NOT NULL DEFAULT 0 CHECK (onsite_uzs >= 0);
ALTER TABLE bookings ADD CONSTRAINT onsite_within_total CHECK (onsite_uzs <= total_uzs);
-- When the traveller's credit for this visit was given (or decided against).
ALTER TABLE bookings ADD COLUMN credit_at TIMESTAMPTZ;
-- The traveller asked for news about this booking by WhatsApp.
ALTER TABLE bookings ADD COLUMN whatsapp BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX bookings_credit_due ON bookings(date) WHERE status = 'confirmed' AND credit_at IS NULL;

-- SilkRoad credit is a voucher of its own kind: one per e-mail address, filled after every visit.
ALTER TABLE vouchers ADD COLUMN source TEXT NOT NULL DEFAULT 'gift' CHECK (source IN ('gift', 'reward'));
ALTER TABLE vouchers DROP CONSTRAINT vouchers_amount_uzs_check;
ALTER TABLE vouchers ADD CONSTRAINT voucher_amount CHECK (amount_uzs >= 0 AND amount_uzs <= 20000000 AND (source = 'reward' OR amount_uzs >= 50000));
CREATE UNIQUE INDEX vouchers_one_reward ON vouchers (lower(buyer_email)) WHERE source = 'reward';
