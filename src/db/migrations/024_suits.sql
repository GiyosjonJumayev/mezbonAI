-- What an offer suits, as the provider states it: food rules, step-free access, children, a woman host.
-- Travellers filter on these; the offer page says the provider gave them.
ALTER TABLE listings ADD COLUMN suits TEXT[] NOT NULL DEFAULT '{}' CHECK (suits <@ ARRAY['halal', 'vegetarian', 'wheelchair', 'kids', 'women']::TEXT[]);
CREATE INDEX listings_suits ON listings USING GIN (suits);
