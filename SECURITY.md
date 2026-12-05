# Security

Please report a vulnerability privately through GitHub: **Security → Report a vulnerability**. Do not open a public issue.

## What protects whom

| Risk | Measure |
|---|---|
| Stolen database | Access keys, sessions, one-time links and calendar addresses are stored as SHA-256 hashes. No card data is stored at all. Booking and trip links are stored as they are, because guests have no account. So is the key that signs push notifications. |
| Stolen password | There are no provider passwords. Passkeys are bound to the site and need a fingerprint, face or PIN. |
| Guessed sign-in code | Six digits, one use, 10 minutes, five tries, newest code only, stored as a hash. Asking and guessing are limited per address and per e-mail; replies never say whether an account exists. A confirmation code cannot be used to sign in. |
| Stolen session | HttpOnly, SameSite=Strict, Secure cookies with the `__Host-` prefix on HTTPS. Devices are listed. One button signs out everywhere and replaces the key. |
| Another website acting for a provider | Origin check on every change, JSON only, strict cookies. A sign-in link asks before switching accounts. |
| Script injection | Text is never inserted as HTML. The content security policy allows no inline scripts or styles. |
| SQL injection | Every value is a bound parameter. |
| Forged payment | Octo's notification is never believed: the server asks Octo. Click's calls must carry its signature. Payme must present its key; its addresses can be enforced with `PAYME_CHECK_IP=1`. Amounts and ids must match. |
| Stranger at the door | A host's exact address and phone are shown only to a guest whose booking is confirmed. A guest's phone is shown only to their host, and the e-mail to nobody. |
| Reading one host's income | Public impact figures need at least three earning hosts. |
| Contacts in letters of intent | Seen only by an administrator. Withdrawing a letter erases the phone and e-mail at once; the letter with its name is deleted 90 days later. The exact signed text is kept with its SHA-256 hash. |
| Our pages inside another site | Framing is refused. A demonstration may frame only itself, for the live stage. |
| Live streams | They carry only "something changed", never names, amounts or booking links. An unlisted offer is announced only to those who have it open. Streams are limited per address and in total. |
| A price changed between seeing and paying | The booking states the total the guest saw; a higher one is refused. The server alone computes the price. |
| Waiting list addresses | One message each, at most ten waits per address, limited signing up, deleted after the day. The provider sees only numbers. Opening the link in the message changes nothing by itself. |
| Resellers | Each has its own key, stored only as a hash and shown once. A key sees only offers its makers allowed for resale and only its own bookings. Revoking it stops sales at once. A reseller's share comes from a price a visitor can never set. |
| Our booking box on other websites | Only the booking box of one offer may be framed. Provider cookies are SameSite=Strict, so a framing site can never act for a provider. Payment opens in a new tab. |
| Promo codes | Checking codes is limited per address, and every refusal looks the same. A discount can never exceed the platform's share. |
| Pages for search engines | Text from offers is escaped before it goes into the page; structured data cannot close its script element. Bookings and private pages say noindex. |
| Group requests | The guest's e-mail is never shown to the maker; the platform sends the answer. A quote can only be booked at the price shown, once. Asking is limited per address and per e-mail. |
| Referral codes | A reward is given once per paying friend and never for booking with one's own code. Guest codes are kept apart from campaign codes. |
| Gift vouchers | The code exists only once paid. The balance is taken inside the booking's payment, with a check that it is still there, so two bookings cannot spend the same money; a refund gives it back once. Checking codes is limited per address and every refusal looks the same. |
| Bank details | A provider's account number is shown only to that provider and to administrators, and every change is in the audit log. Recording a payout list is all or nothing. |
| AI guide | The visitor's question and the conversation are sent as data inside tags; the guide is told never to follow instructions inside them. 20 questions a minute and 40 an hour per visitor. Translations of site texts are made once per language and stored, so visitors cannot trigger repeated AI costs. |
| Team members | Each request from a member's session is checked against the member's role before it runs: guides reach only their assigned visits, tickets and those guests' messages; managers everything except money, plans, bank, contacts, sign-in secrets and the team. Invitations and sign-in links are single-use secrets kept only as hashes (7 days and 30 minutes); the sign-in answer is the same whether or not an address is in a team. Removing a member deletes their sessions. Guides never receive prices or income. |
| Chat photos and videos | The type is read from the bytes (JPEG, PNG, WebP, MP4/MOV, WebM), never from the name; photos up to 6 MB and videos up to 40 MB, read only after the sender is checked. GPS and other hidden data are removed: EXIF, XMP and IPTC from JPEG, text chunks from PNG, EXIF and XMP from WebP, and the ©xyz, loci and ISO 6709 location entries from the MP4/MOV movie header. Files have 128-bit names, are served only by that name with ranges for video, and may be used once in their own conversation. Unsent files are deleted after a day, all files of a conversation with it. At most 40 files an hour per conversation and 60 uploads an hour per visitor. |
| Chat | A traveller's link to a conversation is a 32-character secret kept only as a hash; e-mail links and signed-in devices get their own. A provider sees only their own conversations and never the traveller's e-mail. Phone numbers, links, e-mails and card numbers are hidden before translation and storage. Starting a conversation is limited like other e-mail forms, sending to 30 messages a minute per conversation, translating to 60 a ten minutes per visitor. A closed conversation refuses new messages and new conversations from the same address. Conversations, advertisement requests and questions are deleted once nobody has written for the retention period (`RETENTION_DAYS`, a year by default); links older than 180 days expire except the newest of each conversation. |
| Maps and address search | Map pictures and address search are fetched by the server, kept on disk and limited to Uzbekistan; all visitors together can make it fetch at most 240 new pictures a minute (`tileBudget`), so the shared map service cannot be flooded through us; the visitor's browser never contacts the map provider, so the Content-Security-Policy stays `'self'`. A home is shown as an area of about 1 km (two decimals) until a guest books; only guides, tour companies and tourism businesses may publish an exact office. |
| Advertising | Advertisements and service names refuse phone numbers, links and card numbers; messages from travellers have them hidden, and the provider never gets the traveller's e-mail. Every card is marked as an advertisement. A free trial is given once per provider, inside a database lock. Paid days come only from a settled payment. An administrator can stop an advertisement with a reason, which also closes its contact details. |
| Published contacts | Phone, Telegram and website are checked (+998 numbers, Telegram names, https only), never written into a page, opened only by a tap while the provider advertises, limited to 30 openings an hour per visitor and counted. Travellers are reminded to pay only through the platform. |
| Profile numbers | Views are counted once per visitor and half hour, per day and provider only; nothing about the visitor is stored. |
| Group tours | Only the holder of the secret guide key can move or end a tour; the 6-character code only lets people follow. Rooms are in memory, hold at most 200 followers, close after 4 idle hours, and a visitor can open 10 a hour. |
| Heritage numbers and stamps | Counts are per day and site only; one visitor counts once per kind each half hour. Stamps and the "I'm here" location check stay on the phone; the location is never sent. |
| Camera AR | The camera is used only after a tap and the browser's permission prompt, only on this site (Permissions-Policy `camera=(self)`); the picture never leaves the phone. |
| Guest sign-in | A six-digit code, one use, 10 minutes, five tries, stored as a hash; any address can ask for one (that is how a traveller opens an account), limited per address and per network, and the reply never says whether the address has bookings. A guest session is separate from a provider session and sees only that guest's bookings. |
| Questions before booking | Contacts are hidden from questions, answers and provider stories, so payment stays on the platform. The provider never sees the guest's e-mail. |
| Guessing who has an account | Sign-in and "find my booking" by e-mail give the same answer for every address. |
| Double sale, double payment, double refund | Row locks, unique constraints and idempotent steps, tested with simultaneous requests. |
| Insider or leaked server account | The server's database account cannot change tables or rewrite the audit log. A trigger stops even the owner from editing it. |
| Guessing | 192-bit secrets. Sign-in, administration, booking, AI and reports are rate limited per address (per /64 for IPv6). |
| Malicious upload | Only JPEG, PNG and WebP by content, with random names and size limits. |
| Server pointed at inside addresses | Push endpoints are limited to real push services. Payment redirects only go to the payment company. |
| Prompt injection | Guest and provider text is passed to the AI as data. The assistant can only propose; the provider approves; normal checks apply. |
| Stolen session changing where money goes | Bank account, phone, e-mail, passkeys and the backup key can be changed only within 15 minutes of a real sign-in, or after confirming again with a passkey, a code to the confirmed e-mail or the backup link. Every such change is e-mailed and pushed to the owner. |
| Payout to a scammer's account | Money goes only to a provider an administrator verified (or the automatic rules, which are off by default), who is not suspended, and whose bank account has not changed for 72 hours. The account holder's name is checked like a display name. |
| A provider posing as the platform | Names may not contain SilkRoad, administration, support, a bank or a payment company, in any alphabet or with look-alike letters; no word may mix alphabets; hidden and direction-changing characters are removed; no phone, link or card in a name. The same holds for guest names. |
| Paying outside the platform | Card and account numbers, links, e-mails and @handles are hidden in messages before translation, so neither side nor a notification sees them; a phone passes only once a visit is confirmed. Requests for cash, transfers or "cancel and pay me" are flagged to the reader and to the administrator. Offers cannot be published with a phone, link or card in their text, and public reviews lose them. |
| Fake receipts and "pay here" e-mails | Every e-mail ends with a line, in the reader's language, that SilkRoad never asks for a card number, SMS code or password and that payment happens only on the booking page. The booking page and the provider's cabinet say the same. |
| Reporting a scam | Guests and providers report the other side of a booking in one tap. The administrator sees the booking's messages with what was hidden in them, scam reports first. |
| Deposits paid in person | The rest of a deposit booking is shown on the booking, the ticket and the scanner, with a warning never to transfer it in advance; the deposit always covers the platform's share, and payouts count only money paid online. |
| SilkRoad credit | Given by a background job once per booking (a row lock and a timestamp), only for paid, delivered, not refunded bookings with an e-mail; one card per address, so balances cannot be split to dodge limits. |
| WhatsApp | Sent only to travellers who ticked the box, never to providers' or travellers' contacts otherwise; the token stays on the server. |
| Wallet passes | Only for a confirmed booking. The Google pass is kept by Google, so it holds no booking link and its id is a hash, not part of the booking secret. The Apple pass stays on the phone. Keys are read from files at start; a key that cannot be read stops the start. |
| Agency portal | The `sr_` key is sent once and exchanged for a random 30-day session; only the session's SHA-256 is stored, and the cookie is HttpOnly, SameSite and `__Host-` on https. Sign-in is rate limited. Every query is scoped to the signed-in agency, so one agency cannot see or cancel another's bookings. Switching an agency off ends its sessions. |
| Investor links | The secret is after `#` in the link, so no server or proxy log sees it, and the page moves it out of the address bar into this tab's storage at once. It is sent in a POST body, rate limited, stored only as a SHA-256 hash, expires after 7 to 90 days and can be withdrawn. Every opening is counted. The public page shows no money, and the page sends no referrer. |
| Chat with booked guests | Only the booking's provider (or the guide it is assigned to) can open it, and only once it is paid. Phone numbers stay hidden until the visit is confirmed. "Writing…" signals are rate limited and never stored. A booking offer carries no price: the page prices it when read, so a card cannot promise an old or made-up price, and a provider can only offer their own published offers. |
| Photos of places | Fetched by the server from Wikimedia only (thumbnails on `upload.` or `thumb.wikimedia.org`), checked to be a real JPEG or PNG, kept on disk and served from this site, so visitors are not tracked by a third party and the Content-Security-Policy stays `'self'`. All visitors together may make the server fetch at most `sightBudget` (150) new photos a minute. Credits are shown as plain text; links only go to Wikimedia and licence pages. |
| Places desk | Only a signed-in administrator can add, edit or hide places and upload photos. Uploads must be real JPEG, PNG or WebP of at most 2.5 MB, get random file names and lose their GPS and other hidden data. Every change is written to the audit log. |
| Place visitors | A visit is counted once per visitor, place and day. The visitor's address is kept in memory for that day only to avoid counting twice; the database keeps daily totals and nothing about the person. |
| Daily users | The dashboard's activity counts keep one row per person, group and day with a keyed hash (HMAC-SHA256 with a random secret stored in `settings`), never an e-mail, IP address, account id or cookie. Crawlers and link previews are skipped. Rows older than 400 days are deleted every day. Only administrators can read the numbers. |
| Held places | Only the provider who owns the offer can hold or release its places, and only for an active agency on an offer shared with agencies. Every booking checks the holds under the same lock that stops double selling, so held places cannot be taken by a traveller or another agency, and holds on one offer can never add up to more than its size. |
| Agency invoices | An issued invoice is a frozen copy: one per agency and month, numbered from a sequence inside the same transaction, and checked so that gross minus commission equals what is payable. In the CSV, cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading `'`, so a spreadsheet does not run them as formulas. |
| "Good for" claims | Only five fixed words can be saved; the page says they come from the host. |
| Questions to support | Rate limited per address and per e-mail. Card numbers and contacts are removed from the text; a pasted booking link keeps only its token. Requests are seen only by administrators and the support address. |
| Old personal data | Guest names and messages are removed `RETENTION_DAYS` (365) after a visit. Amounts stay for accounting. |

## Running it safely

- Keep `.env` private. Rotate `ADMIN_KEY` to end every administrator session.
- Give `MIGRATE_URL` (the owner account) only to the machine that runs migrations. The compose file keeps both on one server for simplicity.
- Back up daily, keep copies elsewhere, and run `npm run backup -- --verify` regularly.
- Use `TRUST_PROXY=1` only behind your own reverse proxy.

## Known limits

- One administrator key and no separate administrator accounts. Turn on two-step sign-in (`npm run admin:totp`) and restrict `/admin` in Caddy to your own addresses if you can.
- A booking link opens the booking for whoever has it, like a paper ticket.
- Click signs its calls with MD5 and SHA-1, because its protocol requires it.
- Rate limits are kept in memory and reset when the server restarts.
- The live stage creates a temporary provider for anyone who opens it. It exists only with test payments, is limited per address, stays out of search and is deleted after a day.
- No independent penetration test has been done.
