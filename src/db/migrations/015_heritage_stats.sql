-- How the historic-site pages are used: one row per day and site, counts only, nothing about a visitor.
CREATE TABLE heritage_daily (
  day DATE NOT NULL,
  site_id TEXT NOT NULL,
  views INT NOT NULL DEFAULT 0,
  tours INT NOT NULL DEFAULT 0,
  finished INT NOT NULL DEFAULT 0,
  questions INT NOT NULL DEFAULT 0,
  ar INT NOT NULL DEFAULT 0,
  clicks INT NOT NULL DEFAULT 0,
  groups INT NOT NULL DEFAULT 0,
  embeds INT NOT NULL DEFAULT 0,
  PRIMARY KEY (day, site_id)
);
