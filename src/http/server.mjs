// The HTTP server: security first, then payment callbacks, then JSON routes, then files.
import http from "node:http";
import path from "node:path";
import QRCode from "qrcode";
import { adminSessions } from "../domain/admin.mjs";
import { fail } from "../lib/util.mjs";
import { checkOrigin, clientIp, cookie, cookies, limiter, readBody, readJson, secureHeaders, toAppError } from "./guard.mjs";
import { createOctoApi } from "./octo.mjs";
import { createRoutes } from "./routes.mjs";
import { createSeo } from "./seo.mjs";
import { createCities } from "./cities.mjs";
import { createStatic } from "./static.mjs";
import { createTours } from "./tours.mjs";
import { createMaps } from "./maps.mjs";
import { createSights } from "./sights.mjs";
import { createActivity } from "./activity.mjs";
import { LIMITS, createMedia } from "./media.mjs";
import { PROMO_VIDEO_MAX } from "../domain/promo.mjs";
import { allowed } from "../domain/team.mjs";

const device = (ua = "") => [/Edg/.test(ua) ? "Edge" : /Firefox/.test(ua) ? "Firefox" : /Chrome/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Brauzer", /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : ""].filter(Boolean).join(", ");

/** Public pages whose opening counts a visitor (the traveller app, the investor and impact pages). */
const PUBLIC_PAGES = new Set(["/", "/impact", "/investorlar", "/investors", "/video"]);

export function createHttp(app) {
  const { core, payments, config, live } = app;
  const photos = path.join(config.dataDir, "photos");
  const tours = createTours(), maps = createMaps({ config, fetchFn: app.fetchFn }), sights = createSights({ config, fetchFn: app.fetchFn }), activity = createActivity({ db: app.db }), media = createMedia(config);
  const octo = createOctoApi(app), routes = createRoutes({ ...app, photos, tours, maps, sights, media }), cities = createCities({ ...app, sights }), seo = createSeo({ ...app, cities }), serve = createStatic({ photos, page: seo.page }), admins = adminSessions(config.adminKey, config.adminTotp);
  const streams = new Map(); // host id → Set of open event streams
  const limitWrite = limiter(90, 60e3), limitTiles = limiter(900, 60e3), limitUpload = limiter(60, 3600e3), limitPayCallback = limiter(1200, 60e3), limitRead = limiter(600, 60e3);
  const SESSION = config.https ? "__Host-sr" : "sr", ADMIN = config.https ? "__Host-sra" : "sra", GUEST = config.https ? "__Host-srg" : "srg", AGENCY = config.https ? "__Host-srp" : "srp";

  const server = http.createServer(async (req, res) => {
    secureHeaders(res, config);
    const json = (s, v) => {
      res.writeHead(s, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
      res.end(JSON.stringify(v));
    };
    try {
      const url = new URL(req.url, "http://x"), { pathname } = url, ip = clientIp(req, config.trustProxy);

      // Resellers: their own key, no cookies, their own error format.
      if (pathname.startsWith("/octo/")) return await octo(req, res, pathname.slice(5), url.searchParams);
      // A provider's own website may show the booking box of one offer. Provider cookies are SameSite=Strict, so a framing site can never act for them.
      if (pathname === "/" && url.searchParams.get("embed") === "1") res.setHeader("Content-Security-Policy", res.getHeader("Content-Security-Policy").replace(/frame-ancestors '[a-z]+'/, "frame-ancestors *"));
      // Payment companies: they have their own authentication and no cookies.
      if (pathname.startsWith("/pay/") && req.method === "POST") {
        limitPayCallback(ip);
        const raw = (await readBody(req, 20e3)).toString();
        if (pathname === "/pay/payme") return json(200, await payments.payme(req.headers.authorization, raw, ip));
        if (pathname === "/pay/click") return json(200, await payments.click(raw));
        if (pathname === "/pay/uzum") {
          let body;
          try { body = JSON.parse(raw); } catch { throw fail(400, "JSON noto‘g‘ri"); }
          return json(200, await payments.uzumNotify(body));
        }
        if (pathname === "/pay/octo") {
          let body;
          try { body = JSON.parse(raw); } catch { throw fail(400, "JSON noto‘g‘ri"); }
          return json(200, await payments.octoNotify(body));
        }
      }

      const jar = cookies(req), key = req.headers["x-host-key"] ?? jar[SESSION];
      // Daily users for the dashboard: a public page opened, or a request from someone signed in.
      const publicPage = req.method === "GET" && PUBLIC_PAGES.has(pathname);
      if (publicPage || (pathname.startsWith("/api/") && (jar[SESSION] || jar[GUEST] || jar[AGENCY]))) activity.track({ page: publicPage, ip, ua: String(req.headers["user-agent"] ?? ""), host: jar[SESSION], guest: jar[GUEST], agency: jar[AGENCY] });
      if (req.method === "POST") checkOrigin(req, config, Boolean(jar[SESSION] || jar[ADMIN] || jar[GUEST] || jar[AGENCY]));
      const setCookie = (c) => res.setHeader("Set-Cookie", [...[res.getHeader("Set-Cookie") ?? []].flat(), c]);
      const session = { token: jar[SESSION], set: (v, age) => setCookie(cookie(SESSION, v, age, config.https)) };
      const adminSession = { twoStep: admins.twoStep, open: (k, c) => setCookie(cookie(ADMIN, admins.open(k, c), admins.maxAge, config.https)), close: () => setCookie(cookie(ADMIN, "", 0, config.https)) };

      if (pathname === "/api/host/events" && req.method === "GET") {
        const h = await core.authHost(key), set = streams.get(h.id) ?? new Set();
        if (set.size >= 10) throw fail(429, "Juda ko‘p ochiq oyna", "rate");
        res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
        res.write(": ok\n\n");
        streams.set(h.id, set.add(res));
        const ping = setInterval(() => res.write(": ping\n\n"), 25e3);
        // A revoked session must not keep listening.
        const recheck = setInterval(() => core.authHost(key).catch((e) => { if (e.status === 401) res.end(); }), 60e3);
        res.on("close", () => {
          clearInterval(ping);
          clearInterval(recheck);
          set.delete(res);
          if (!set.size) streams.delete(h.id);
        });
        return;
      }
      // Photos and videos of conversations: by a 128-bit name only, in byte ranges for video players.
      const mediaFile = ["GET", "HEAD"].includes(req.method) && /^\/media\/([a-f0-9]{32}\.[a-z0-9]{3,4})$/.exec(pathname);
      if (mediaFile) { limitRead(ip); return await media.serve(req, res, mediaFile[1]); }
      // An upload for a conversation, sent as raw bytes (no base64), by the traveller's link or the provider.
      const upload = req.method === "POST" && (/^\/api\/chats\/([A-Za-z0-9_-]{20,64})\/upload$/.exec(pathname) ?? /^\/api\/host\/chats\/([A-Za-z0-9_-]{1,64})\/upload$/.exec(pathname));
      if (upload) {
        limitUpload(ip);
        const kind = url.searchParams.get("kind") === "video" ? "video" : "image", host = pathname.startsWith("/api/host/");
        const who = host ? { credential: key, conversation: upload[1] } : { token: upload[1] };
        await core.chatCheck(who); // who may upload is checked before the bytes are read
        const buf = await readBody(req, LIMITS[kind] + 1024), name = await media.save(buf, kind);
        try { return json(200, await core.chatUpload(who, name, kind, buf.length)); }
        catch (e) { await media.remove([name]); throw e; }
      }
      // A promo video for an offer, as raw bytes: who may put it there is checked before the bytes are read.
      const promo = req.method === "POST" && /^\/api\/host\/listings\/([A-Za-z0-9_-]{1,64})\/video$/.exec(pathname);
      if (promo) {
        limitUpload(ip);
        const q = Object.fromEntries(url.searchParams), lang = String(q.lang ?? "");
        if ((await core.hostRole(key)) === "guide") throw fail(403, "Ruxsat yo‘q", "role");
        await core.promoCheck(key, promo[1], lang);
        const name = await media.save(await readBody(req, PROMO_VIDEO_MAX), "video");
        let old;
        try { old = await core.promoPut(key, promo[1], { lang, file: name, w: Number(q.w), h: Number(q.h), seconds: Math.round(Number(q.seconds)) }); } catch (e) { await media.remove([name]); throw e; }
        if (old) await media.remove([old]);
        return json(200, { ok: true, file: name });
      }
      const tile = req.method === "GET" && /^\/tiles\/(\d{1,2})\/(\d{1,6})\/(\d{1,6})\.png$/.exec(pathname);
      if (tile) { limitTiles(ip); return await maps.tile(res, +tile[1], +tile[2], +tile[3]); }
      const sight = req.method === "GET" && /^\/sights\/([a-z0-9]{2,32})-(s|l)\.img$/.exec(pathname);
      if (sight) { limitTiles(ip); return await sights.image(res, sight[1], sight[2]); }
      const chatLive = req.method === "GET" && /^\/api\/chats\/([A-Za-z0-9_-]{20,64})\/live$/.exec(pathname);
      if (chatLive) { limitRead(ip); return live.open(res, `c:${await core.chatId(chatLive[1])}`, ip); }
      const followTour = req.method === "GET" && /^\/api\/tours\/([A-Za-z0-9]{6})\/live$/.exec(pathname);
      if (followTour) { limitRead(ip); return tours.open(res, followTour[1]); }
      const stream = req.method === "GET" && /^\/api\/(?:live|listings\/([\w-]{1,64})\/live|bookings\/([\w-]{1,64})\/live)$/.exec(pathname);
      if (stream) {
        limitRead(ip);
        return live.open(res, stream[1] ? `l:${(await core.published(stream[1])).id}` : stream[2] ? `b:${await core.bookingId(stream[2])}` : "all", ip);
      }
      if (pathname === "/api/qr.svg" && req.method === "GET") {
        limitRead(ip);
        const svg = await QRCode.toString((url.searchParams.get("text") ?? "").slice(0, 300) || " ", { type: "svg", margin: 1, color: { dark: "#0f2740", light: "#ffffff" } });
        res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "private, max-age=3600" });
        return res.end(svg);
      }
      const ics = req.method === "GET" && /^\/api\/bookings\/([A-Za-z0-9_-]{1,64})\/calendar\.ics$/.exec(pathname);
      if (ics) {
        const text = await core.calendar(ics[1]);
        res.writeHead(200, { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="mezbon.ics"', "Cache-Control": "no-store" });
        return res.end(text);
      }
      const pkpass = req.method === "GET" && /^\/api\/bookings\/([A-Za-z0-9_-]{1,64})\/ticket\.pkpass$/.exec(pathname);
      if (pkpass && app.wallet?.apple) {
        const file = await app.wallet.apple(pkpass[1]);
        res.writeHead(200, { "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": 'attachment; filename="silkroad.pkpass"', "Cache-Control": "no-store" });
        return res.end(file);
      }
      // An agency's month as a spreadsheet file: the issued invoice if there is one, otherwise the statement so far.
      const csv = req.method === "GET" && /^\/api\/agency\/statements\/(\d{4}-\d{2})\.csv$/.exec(pathname);
      if (csv) {
        limitRead(ip);
        const r = await app.agencies.agencyOf(jar[AGENCY]), v = await app.agencies.agencyStatement(r, csv[1]);
        res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="silkroad-${v.id ?? csv[1]}.csv"`, "Cache-Control": "no-store" });
        return res.end(app.agencies.invoiceCsv(v));
      }
      const feed = req.method === "GET" && /^\/calendar\/([A-Za-z0-9_-]{32})\.ics$/.exec(pathname);
      if (feed) {
        limitRead(ip);
        const text = await core.hostCalendar(feed[1]);
        res.writeHead(200, { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, no-store" });
        return res.end(text);
      }
      if (/^\/(api|feeds)\/|^\/healthz$/.test(pathname)) {
        for (const r of routes) {
          const m = r.method === req.method && r.re.exec(pathname);
          if (!m) continue;
          if (r.admin) admins.check(jar[ADMIN]);
          // A team member's session works in the cabinet only as far as the member's role allows.
          if (key && (r.key.includes("/api/host") || /^POST \/api\/auth\/(rotate|passkey)/.test(r.key))) {
            const role = await core.hostRole(key);
            if (role && !allowed(role, r.key)) throw fail(403, "Bu amal sizning rolingiz uchun yopiq", "role");
          }
          let body = {};
          if (req.method === "POST") {
            limitWrite(ip);
            body = await readJson(req, /\/photo$|\/review$|\/promo\/texts$|^\/api\/admin\/visits$|^\/api\/host\/(avatar|photos)$/.test(pathname) ? 4e6 : 20e3);
          } else limitRead(ip);
          return json(200, await r.fn({ id: m[1], q: url.searchParams, body, key, ip, label: device(req.headers["user-agent"]), session, adminSession, guest: { token: jar[GUEST], set: (v, age) => setCookie(cookie(GUEST, v, age, config.https)) }, agencyCookie: { token: jar[AGENCY], set: (v, age) => setCookie(cookie(AGENCY, v, age, config.https)) } }));
        }
        throw fail(404, "Topilmadi", "notfound");
      }
      if (req.method !== "GET" && req.method !== "HEAD") throw fail(405, "Ruxsat yo‘q");
      if (pathname === "/sitemap.xml" || pathname === "/robots.txt") {
        limitRead(ip);
        const xml = pathname === "/sitemap.xml";
        res.writeHead(200, { "Content-Type": xml ? "application/xml; charset=utf-8" : "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" });
        return res.end(xml ? await seo.sitemap() : seo.robots());
      }
      const city = cities.match(pathname);
      if (city) {
        limitRead(ip);
        const html = Buffer.from(await cities.page(city));
        activity.track({ page: true, ip, ua: String(req.headers["user-agent"] ?? ""), host: jar[SESSION], guest: jar[GUEST], agency: jar[AGENCY] });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "Content-Length": html.length });
        return res.end(req.method === "HEAD" ? undefined : html);
      }
      await serve(req, res, pathname, url.searchParams);
    } catch (e) {
      const known = toAppError(e);
      if (!known) console.error(e);
      if (res.headersSent) return res.end();
      json(known ? known.status : 500, { error: known ? known.message : "Serverda xato", code: known ? known.code : "other", ...(known?.item && { item: known.item }) });
    }
  });
  server.headersTimeout = 15e3;
  server.requestTimeout = 30e3;
  return { server, push: (hostId, ev) => { for (const r of streams.get(hostId) ?? []) r.write(`data: ${JSON.stringify(ev)}\n\n`); } };
}
