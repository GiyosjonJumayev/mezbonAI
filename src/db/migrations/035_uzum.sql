-- Uzum Checkout (Uzum Bank) as a card gateway next to Octo, Click and Payme.
ALTER TABLE payments DROP CONSTRAINT payments_provider_check, ADD CONSTRAINT payments_provider_check CHECK (provider IN ('octo','uzum','payme','click','test','credit','reseller','voucher'));
