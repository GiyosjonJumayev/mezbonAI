// How much travellers are likely to search in the coming months. Plain arithmetic that an official can check by hand:
// the last four weeks, their change against the four weeks before (damped, so one busy week does not run away), and the
// season, but only once a full year has been seen. Too few searches give no number at all.
export const WINDOW = 28, MIN_SEARCHES = 10, MIN_YEAR = 100, AHEAD = 3;

const addMonths = (m, n) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo - 1 + n, 1)).toISOString().slice(0, 7); };
export const daysIn = (m) => { const [y, mo] = m.split("-").map(Number); return new Date(Date.UTC(y, mo, 0)).getUTCDate(); };
/** The next AHEAD whole months after the month `m`. */
export const nextMonths = (m) => Array.from({ length: AHEAD }, (_, i) => addMonths(m, i + 1));

/** Change between two periods, pulled towards "no change" while numbers are small, and never beyond half or double. */
export const trendOf = (recent, previous) => Math.min(2, Math.max(0.5, (recent + 10) / (previous + 10)));

/**
 * How a calendar month compares with the present one, from `history` { "2026-04": searches }: the last twelve whole
 * months, all of them seen and at least MIN_YEAR searches in all. Otherwise null.
 */
export function seasonOf(history, now, month) {
  const year = Array.from({ length: 12 }, (_, i) => addMonths(now, -12 + i)), seen = year.map((m) => history[m]);
  if (seen.some((n) => n == null) || seen.reduce((a, b) => a + b, 0) < MIN_YEAR) return null;
  const mean = seen.reduce((a, b) => a + b, 0) / 12, at = (m) => (seen[year.findIndex((y) => y.slice(5) === m.slice(5))] + mean / 2) / (mean * 1.5); // a quiet month is not zero
  return at(month) / at(now);
}

/** One region: { status, trend, seasonal, months: [{ month, searches, low, high }] }; `searches` is null when unknown. */
export function forecast({ recent, previous, history = {}, now }) {
  const known = recent >= MIN_SEARCHES, trend = trendOf(recent, previous);
  const months = nextMonths(now).map((month, i) => {
    if (!known) return { month, searches: null, low: null, high: null };
    const season = seasonOf(history, now, month), push = trend ** [0.5, 0.75, 0.875][i]; // each further month adds half as much of the trend
    const n = (recent / WINDOW) * daysIn(month) * push * (season ?? 1), wide = 1.64 * Math.sqrt(2 * n * (1 + i * 0.5)); // searches come in bursts: twice the spread of pure chance
    return { month, searches: Math.round(n), low: Math.max(0, Math.round(n - wide)), high: Math.round(n + wide) };
  });
  return { status: !known ? "unknown" : trend >= 1.15 ? "up" : trend <= 0.87 ? "down" : "steady", trend: known ? trend : null, seasonal: known && nextMonths(now).every((m) => seasonOf(history, now, m) != null), months };
}
