// One place: P(id, region, kind, [lat, lng], photo, { site, years }, [uz], [en], [ru]),
// each language as [name, city, about, address]. `years` is the same in every language ("1127") or [uz, en, ru].
// `photo` is a file on Wikimedia Commons; `site` links to a 3D model with an audio tour.
export const P = (id, region, kind, geo, photo, extra, uz, en, ru) => ({
  id, region, kind, geo, photo, site: extra.site ?? null,
  i18n: Object.fromEntries([["uz", uz], ["en", en], ["ru", ru]].map(([l, [name, city, about, address]], i) => [l, { name, city, about, address, years: Array.isArray(extra.years) ? extra.years[i] : extra.years ?? "" }])),
});
