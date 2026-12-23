# SilkRoad Experience OS 32.0

**AI-powered Tourism Business Operating System.** Every Local Experience. One Digital Platform. [O‘zbekcha](docs/README.uz.md)

A system that brings local tourism businesses in Uzbekistan online, helps them sell, and helps them earn more.

1. **AI Business Assistant** creates a professional digital service from spoken Uzbek and helps run it.
2. **Smart Experience Booking** manages services, time slots, capacity, trips, payments, refunds and QR check-in.
3. **Tourism Intelligence** shows what travellers look for and how the business performs.

![Home page](docs/screenshots/home.png)

Screenshots show made-up data. See [what still needs the outside world](#what-still-needs-the-outside-world).

## What is new in 13.0: sign-up and sign-in

| | |
|---|---|
| **Passkeys first** | The browser offers a saved passkey right in the email field, with nothing to click. A button does the same for those who prefer it. No passwords exist to be stolen or forgotten. |
| **Six-digit e-mail codes** | Sign in on any device with a code that arrives by e-mail. It works once, for 10 minutes and 5 tries, is stored only as a hash, and the answer never reveals whether an address has an account. The e-mail link still works too. |
| **Sign-up in one short form** | Name, type of work as cards, and an optional e-mail. Then a checklist in the cabinet secures the account: create a passkey, confirm the e-mail with a code, save the backup link. |
| **Clear separation** | "Sign in" and "Open a cabinet" are tabs; a first visit opens on sign-up, a returning one on sign-in. Errors appear under the form, where a screen reader and the eye look for them. |

## New in 34.0: demand forecast, agency quotes, city pages, festivals, ready trips and a craft passport

- **Demand forecast for the Tourism Committee** (`/qomita`). For each region: how many searches to expect in each of the next three months, with a likely range, next to guests already booked, dates travellers asked for and places on sale. Below it, where a new provider is needed: searches that found nothing. The method is printed under the table: the last 28 days, a damped change against the 28 before, and last year's season once a full year of data exists. A region with fewer than 10 recent searches gets no number.
- **Quotes for tour agencies** (`/agentlik`, "Quotes"). An agency picks experiences, adds services of its own (hotel, car), sets a margin and sends its client one link in any of the ten languages. The client sees the agency's name and price, never the trade price or the margin, and can accept, print or save a PDF. The agency sees when the quote was opened or accepted and books each service once. Prices are computed on the server; places are held only when booked.
- **City and craft pages** (`/en/samarkand`, `/de/rishton/pottery`). Eleven cities in ten languages, written on the server with real offers, places, festivals, `hreflang`, structured data and a sitemap. A craft page exists only where somebody offers it, and is offered to search engines only when a real (not sample) provider does.
- **Ready-made trips** (home page and `/?plan=1`). Five named routes in ten languages: Samarkand and Bukhara in 3 days, the crafts of the Fergana Valley, Khiva and Bukhara, a taste of Uzbekistan, the Great Silk Road in 6 days. The planner fills each with offers that are really free a few days ahead, and shows the price per person of those places. A route without enough free places is not shown. One tap builds the route, ready to book and pay as one trip.
- **Craft passport** (My bookings). A stamp for each kind of experience a traveller has really been to, the Silk Road trio of Samarkand, Bukhara and Khiva, a link to the next stamp and a way to share. Made from the traveller's own bookings on their device.
- **Host visit kit** (`/tashrif`, for the team, on a phone). At a craftsperson's home: name and phone, what they say (dictated, or recorded to listen to later), price and times, location, photos, and a consent they hear read aloud and sign on the screen. It works without a connection: the visit stays in the phone and is sent when there is a network, and sending twice never makes two providers. The server accepts a signature only under the exact words, with the price and the commission in them; photos are sent only with a separate yes. Once sent, the voice, photos and signature are erased from the phone. The provider scans a code and their cabinet opens. A provider can take the consent back: the offers leave the site and the signature is erased. Open the page once with a connection and sign in at `/admin` before going. Have a lawyer read the consent text (`public/consent.js`).
- **Pilot desk** (`/admin`, "Pilot"). Goals the team sets itself against numbers counted from the database: providers on sale, visits that happened and were paid for, confirmed letters from agencies and hotels, academy graduates. Also what is not ready yet (domain, payments, e-mail, AI), and the next step for every provider. Sample providers and test payments are left out on a real site.
- **Before you arrive** (`/?safar=1`). In ten languages and readable offline: whether a visa is needed for one's passport, registration, money, emergency numbers to tap and call, and what not to bring. The visa answers follow the Ministry of Foreign Affairs' list; where that page is unclear (USA, China) the guide says so and sends the reader to the embassy. Sources and the date of the last check are printed, and after three months the page warns that it may be out of date: read the sources again and change `CHECKED` in `src/lib/arrival.mjs`.
- **Festivals and holidays** (`/?taqvim=1`). Fifteen events with their sources and offers nearby. A date is shown only when it is fixed or announced; otherwise the usual month and the last known edition. The list is in `src/lib/events.mjs` and needs a yearly check.

## New in 33.0: a video studio for promo videos in ten languages

Hotels, guesthouses, tour operators and hosts in Samarkand, Bukhara, Khiva and other cities add 3 to 7 photos and get short promo videos for foreign markets: one video per language, as Reels, Shorts and TikTok (9:16), square (1:1) or YouTube (16:9), in 720p or 1080p. It is open to anyone at `/video` (with sample photos of Samarkand, Bukhara and Khiva) and to providers under "Video studiya" in the cabinet.

| | |
|---|---|
| **Words for each market** | Claude writes the opening line, a line for each photo, a call to action, a post caption and hashtags separately for each language, as a local copywriter would, from the provider's own facts and what the photos show. It is told never to invent prices, ratings, awards or history. Without an AI key, checked ready-made phrases are used. Every word can be edited before the video is made. |
| **Made in the browser** | The video is drawn on a canvas and encoded with WebCodecs (H.264 and AAC) into an MP4 that starts playing at once; where WebCodecs is missing it is recorded in real time. The photos never leave the device; only small previews go to the AI. Four 18-second videos take about 40 seconds on a laptop. |
| **An Uzbek look and sound** | Each scene opens through a peshtoq, the pointed portal of Samarkand, Bukhara and Khiva, framed in suzani, ikat or glazed-tile patterns. The music (dutar, doira and a drone) is composed by the code itself, the same every time, so there is no licence to clear. |
| **On the offer page** | A provider can put a finished video on a live offer, one per language. A traveller sees it in their language, or in English when there is none. A video with a phone number or other contact can only be downloaded, because offers on the platform carry no contacts. |
| **Limits** | Free texts on the public page: 3 an hour per visitor and 150 a day in total; providers 30 a day. Videos up to 30 MB. |

## Also in 33.0: real photos and a more visual front page

- **Sample offers with real photos.** The demonstration's pottery, silk, suzani, carpets, bread, plov, copper, wood carving, tours and transfers now show real photographs from Wikimedia Commons, chosen by hand (no generated images, and no photos of a named craftsperson's own workshop under a made-up host). The server fetches and caches them like the photos of places, and each offer page names the authors and licences. The demo warms this cache when it starts.
- **A front page led by photos.** The hero wall mixes real photos of crafts, food and the old cities with suzani and ikat patterns. A new "Where to go" row shows Samarkand, Bukhara, Khiva, the Fergana valley and other regions with their offer counts. "Photo credits" at the foot of the page lists every author.
- **Videos in ten languages, made from photos.** Every sample offer (cooking, bread, pottery, silk, suzani, carpets, copper, wood carving, tours, transfers) and every region under "Where to go" has a promo video. It is played by the video studio's own engine straight from the photos: the picture is drawn and the music composed in the traveller's browser, so no video files are stored. It starts in the traveller's language and switches to any of the ten. It has play, pause, seek, mute and full screen, is vertical (9:16) on a phone and wide (16:9) on a computer, and ends with the photo credits. The words are the studio's checked ready-made phrases (`GET /api/promo/words`), so nothing is claimed. A video a host made and put on their offer is always shown first.
- **A traveller's own trip video.** After booking, a traveller turns their own photos (and, if they like, the offer's) into a short video in any of the ten languages: vertical for Reels, Shorts and TikTok, square, or wide. They choose a look and music, can write their own opening line, preview it live, and get a real MP4 on their phone to share through the phone's share sheet, or to download. Their photos never leave the device. The last card names the offer and city, says "Find it on SilkRoad" and carries a QR code back to the offer, so every shared video brings new visitors. It is on every paid or confirmed booking page, and on every offer page as "Make a video of my trip" (`/?xotira=<offer>`).
- **Swipeable card photos.** Each card shows up to five photos with scroll-snap, dots, and arrows on hover for a mouse, as on the large booking sites.

## New in 32.0: a host academy and a quality mark

Six short lessons in the cabinet (welcoming guests, food hygiene, workshop safety, different needs, fair prices, foreign guests and personal data), each with a three-question test graded on the server. Passing all six shows travellers "Trained host" in their language. The SilkRoad quality mark also needs verification and at least three guest ratings averaging 4.5, and is worked out each time, so it is lost when ratings fall. It is the platform's own mark, not a state certificate, and the cabinet says so.

## New in 32.0: a simpler way to post an offer

While a provider speaks or types, the five things to say (what, where, how long, price, group size) are ticked off. The editor is now seven numbered steps instead of one long form, with a readiness list whose items jump to the field, ready-made durations and start times, drag-and-drop photos with short tips, the guest's view of the card, what the provider keeps per guest after commission, and the price range of similar offers. A draft saves itself after each change; a live offer changes only on "Saqlash". On a phone the list shows only what is missing.

## New in 32.0: a regional tourism report for the Tourism Committee

`/qomita` is one printable page for the Tourism Committee (the whole country) or a regional tourism department (its own region), for 30 days, 90 days or a year.

| | |
|---|---|
| **What it shows** | Visits that happened (paid, confirmed, not refunded), guests, guests who booked in a foreign language, guest nights in family guesthouses, money that reached local businesses and their share of takings, the share earned outside Tashkent, regions reached, active businesses and unanswered searches. Then: every region side by side (guests, visits, guest nights, business income, live offers, businesses, place-page views, unanswered searches), 12 months of trend, booking languages, citizenships of foreign guests, popular kinds of experience, the most viewed places, demand gaps ("searched, found nothing") with the biggest one named, E-mehmon registration discipline, and businesses (registered, new, selling, verified, by type). |
| **Privacy** | Counts and sums only: no name, phone, e-mail or passport. Business income is shown for a region or month only when at least three businesses earned, so no one's own income can be read. Sample businesses and test money are left out on a real site; the demo says plainly that its numbers are samples. |
| **Access** | The administrator makes a read-only link in /admin ("Turizm qo‘mitasi va hududlar uchun havolalar"): for whom, for the whole country or one region, for 30, 90 or 365 days. Only the hash of its secret is kept; the secret leaves the address bar at once and stays only in that browser tab. A regional link always shows its own region. Each opening is counted and a link can be withdrawn. A signed-in administrator opens the same page without a link. |
| **Output** | Print or save as PDF (a clean print layout), and CSV of the regions table. |

## New in 32.0: overnight stays and registering foreign guests (E-mehmon)

A foreign visitor who sleeps at a provider's home has to be registered at the place of stay in the state's E-mehmon system. For a family guesthouse or a village host this has been a reason to say no to overnight guests. SilkRoad now carries the paperwork from booking to registration.

| | |
|---|---|
| **Offers with nights** | A provider sets "nights" (0 to 30) on an offer, for example a village day with one night. Travellers see "Overnight stay with your host"; a booking keeps the nights it was sold with. Tickets and transfers cannot have nights. |
| **Passport details before arrival** | The booking page shows a registration card in the traveller's language (10 languages): one form per guest with surname and given names in Latin letters as in the passport, citizenship (every country, named in the reader's language), sex, date of birth, passport number, passport expiry, date of entry and visa. Citizens of Uzbekistan give only their name. The form checks what the server checks (Latin letters, passport format, a passport valid for the whole stay) and asks for consent. The traveller then sees a masked copy (passport ending •••678) and can correct it until the host has registered them. |
| **Sealed for one provider** | The details are encrypted with AES-256-GCM, bound to the booking, readable only by the provider of that booking (owner or manager, not a guide who is not assigned) and never by the dashboard. Every opening is written to the audit log. They are wiped 30 days after departure, or as soon as a booking is cancelled; the record that registration was done stays. |
| **The provider's «Ro‘yxat» tab** | Overnight guests with their status (waiting for details, to register, late, registered), the deadline, citizenships, and the details in a table with a copy button for every value, to type into E-mehmon. "Registered" takes an optional E-mehmon number and works also when the guest showed a paper passport at the door. |
| **Reminders** | The traveller gets an e-mail in their language three days before arrival if no details came; the provider gets a notification and an e-mail on the day of arrival and again when it is not marked as registered three hours after arrival (`STAY_GRACE_HOURS`). Accommodation registers a guest [at the moment of arrival](https://lex.uz/docs/8644096) (decree PF-255 of 1 December 2026). Each is sent once. |
| **For the administrator and the regional report** | The dashboard's «Ro‘yxat» tab shows overnight bookings, guest nights, foreign guests, the share who sent details in advance, the share registered on time, late registrations now, citizenships and regions, with CSV. Counts only. |

SilkRoad does not file anything with the state itself: there is no public E-mehmon interface for this, and the rules change (a new decree on registering foreigners was signed on 1 December 2026). The provider stays responsible for registration and is told to check the current procedure and deadline on [emehmon.uz](https://emehmon.uz).

## Administrator dashboard: who uses the platform, and the money

| | |
|---|---|
| **Activity tab** | How many people used the platform, by day, week, month or year: visitors to the site, signed-in travellers, providers and tour companies, and agencies. Each person counts once per group and period, so weekly and monthly numbers have no repeats. A table shows today, the last 7 and the last 30 days with the share who came back today; four small charts (one per group, each on its own scale) show the trend; new travellers, providers and agencies are counted as they join. |
| **Service use** | Paid and agency bookings, searches, offer and place views, 3D heritage views, travellers' messages and providers' replies, trip plans, AI assistant plans, reviews, group price requests and help requests, for each period, with CSV export. |
| **Income** | The Income tab adds the average booking, the platform's share of takings (take rate) and where income comes from: each sales channel's paid bookings, takings and commission, and commission against plans and ads. The overview opens with who is active today, this week and this month. |
| **Privacy** | A person is stored only as a keyed hash per group and day (HMAC with a secret kept in the database), never an e-mail, IP address or account id. Crawlers and link previews are not counted. Rows are deleted after 400 days. |

## Sign-in and sign-up for everyone

| | |
|---|---|
| **Travellers** | A "Sign in" button in the header opens a sheet in the traveller's language: no password, a 6-digit code by e-mail, and the same code opens an account for someone new, so saved offers, chats and bookings follow them before they have booked anything. Two clear steps (e-mail, code), a hint when the address looks mistyped ("Did you mean anna@gmail.com?"), a button that opens Gmail, Outlook, Mail.ru or Yandex, a 30-second resend, "use another e-mail", and errors under the field. Once signed in, the header shows the traveller's initial with My bookings, Saved and Sign out. The sheet points businesses to their cabinet and agencies to their portal. |
| **Hosts and tour companies** | The business cabinet keeps passkeys and e-mail codes and gains the same typo hint, a mailbox button and a spam hint after the code is sent, links between signing in and opening a cabinet, and links for travellers and agencies who land there. |
| **Agencies** | The portal's door explains what an agency gets, checks the key's format before sending it, lets the key be shown or hidden, warns about Caps Lock, says plainly when a key is wrong or too many tries were made, and shows where to ask for access. |
| **Administrators** | The admin door has a show/hide key, a Caps Lock warning, a clear field for the authenticator code, messages under the form (wrong key, wrong code, locked for 15 minutes) and a way back to the site. |

## New in 31.0: places to visit

| | |
|---|---|
| **Nearly 300 places across the country** | "Places" in the menu (`/?joy=1`) covers what travellers come to see, do and rest at in every region: at least 20 places in each region and in Tashkent city and Tashkent Region (the Syrdarya steppe honestly has 11). Monuments and museums, pilgrimage shrines, ancient cities, bazaars and crafts, and also places for fun (parks, aquaparks, theatres, a circus) and for rest (mountain and lake resorts, spas, yurt camps). Each has a short text written by hand in Uzbek, English and Russian, its address and its dates. The other seven languages are translated by AI once, ten places at a time, and kept. Coordinates come from Wikidata and OpenStreetMap. |
| **Photos with credit** | Photos come from Wikimedia Commons. The server fetches each one once, keeps it on disk and shows it with its author and licence, so a visitor's browser never contacts a third party. Credits are asked for fifty at a time. 231 places have a photo; the other 58, mostly smaller parks, spas and remote sites with no free photo yet, show a map of where they are until an administrator uploads one. |
| **Map and directions** | Every place has a map with its pin and directions in Google Maps, Yandex and 2GIS. The list can be shown as one map of all places; each pin opens its place. Coordinates were checked against OpenStreetMap. |
| **3D** | Seven places open their own 3D model with an audio tour; every place opens in Google Earth's 3D view. |
| **Find and filter** | Search by name or city, choose a region, and filter by kind: architecture, pilgrimage and shrines, museums, ancient sites, bazaars, nature, fun and entertainment, rest and resorts, crafts, modern city. The list shows 24 places at a time with a "Show more" button. The filters stay in the link, so a filtered list can be shared. |
| **Tied to bookings** | A place shows bookable experiences in its region, nearest first, and its four nearest places. An offer's page lists the places within 60 km. |
| **Places desk for administrators** | A "Joylar" tab in the admin console lists every place with its cover, photo count and visitors, filters places without a photo, and edits any place: texts in Uzbek, English and Russian, region, kind and position (click the map). Administrators add new places, hide places (nothing is deleted), and upload up to 12 photos per place. Uploads are made smaller in the browser, checked to be real images and stripped of GPS data; they come first in the gallery, any of them can be made the cover, and the Wikimedia photo can be hidden to replace it. Edited texts are translated again into the other seven languages. Every change goes to the audit log. |
| **Gallery and a picture for every place** | A place shows all its photos in a gallery that opens full screen. A place with no photo yet shows a map of where it is, labelled "Map", until an administrator uploads one. |
| **Visitors** | Each place page counts its visitors, once per visitor a day, and shows the total and the last 30 days. The list can be sorted by "Most visited". Only the daily totals are stored. |

## New in 30.0: a better chat between travellers and providers

| | |
|---|---|
| **One chat after booking** | Once a booking is paid, the traveller's booking page has "Message the host", and the provider's booking card has "Chatda yozish". Both open the same chat as questions before booking, with photos, places, voice and translation, even when the guest booked without an e-mail. A guest who wrote before booking keeps that one conversation. The chat shows which booking it is about. |
| **Booking offers in the chat** | A provider picks one of their offers, a date, a time and the number of people and sends it as a card. The traveller sees the price that booking costs at that moment and books it with one tap; the date and time are already chosen. A card says so when the time is full, past or no longer on sale. |
| **Saved replies** | A provider writes their common answers once (address, what to bring, parking) and puts one into the message box with a tap, to read over before sending. The traveller reads it in their own language. |
| **"Writing…"** | Each side sees when the other is typing. Nothing about it is stored. |
| **Reply speed** | Once a provider has answered three or more conversations, the traveller's chat shows how fast they usually reply (within an hour, a few hours, a day or a few days), counted from the last 90 days. |
| **Inbox filters** | The provider's inbox has a search by name and an "Unread" filter. |
| **Phones after confirmation** | Phone numbers in a booked chat are hidden while the booking waits for the provider and pass once the visit is confirmed, when the platform shares them anyway. |

## New in 29.0: a page for investors

| | |
|---|---|
| **Public page** | `/investorlar` (also `/investors`), in English, Russian and Uzbek, covers what the system does, what is built, how it earns (plan prices and commission are read from the code, not typed in) and what still needs partners. Its live numbers come from the database: offers on sale, providers, regions, completed visits, guests, their languages and checked letters of intent. It shows no money. Sample providers and test payments are left out; a demonstration site says plainly that its numbers are sample data. |
| **Private links** | In the admin, "Investor havolalari" creates a link for one investor, valid for 7, 30 or 90 days. It shows the full live numbers: GMV, SilkRoad revenue and take rate, average booking, repeat guests, provider counts, reply time, rating, refunds, the booking funnel, 12 months of growth as an accessible chart and table, sales channels and guest languages. The admin sees how often each link was opened and can withdraw it at once. |
| **Contact** | Set `INVESTOR_EMAIL` to show a "Contact us" button. Without it, the page tells investors to ask the founder for a private link. |

## New in 28.0: places held for agencies

| | |
|---|---|
| **Held places** | In the cabinet's sales channels tab, a provider can hold places for one agency on one offer: a number of places at each time over a range of dates (up to a year). Nobody else can book those places, on the site, in the trip planner or through another agency. The agency sees them as its own, both in the portal and in the OCTO API. |
| **Back on sale by themselves** | The provider picks when unused places are released: on the day, or 1, 3, 7, 14 or 30 days before the visit. From then on they are everyone's again. The provider can also end a hold early. Bookings already made are never touched. |
| **Never oversold** | All holds on an offer together can never exceed its size. Holding is checked under the same lock as every booking, so two buyers can never get the last place. |
| **Where it shows** | The provider sees each hold, with how much of it the agency has used, and the calendar marks the places still held at each time. The agency portal names each hold on the offer, opens the booking window on the first held day, and marks the times that include its places. |

## New in 27.0: a portal for travel agencies

| | |
|---|---|
| **Agency portal** | At `/agentlik` an agency signs in with the `sr_` key SilkRoad gave it. The key is exchanged for a 30-day HttpOnly session, so it is never kept in the browser. Switching the agency off in the admin ends its sessions. The portal is in English, Russian and Uzbek. |
| **Trade prices** | The agency sees only the offers that providers chose to share with agencies, with the public price and its own price (the public price less its commission) side by side. It can filter them by region, activity and text. |
| **Book for a traveller** | The agency picks a time in the next 7 days and enters the traveller's name, optional e-mail and phone, and its own reference. The booking goes through the same reseller path as the API, so places, payment and the provider's confirmation work the same way. The ticket link appears once the provider confirms. Cancelling is free until 24 hours before the visit. |
| **One invoice a month** | A running statement shows what the agency sold that month and what it owes. Once a month is over and the company's legal name, INN (STIR), address and e-mail are filled in, the agency issues one invoice, numbered `SR-YYYY-NNNNNN` in the order invoices are issued. Its lines are frozen when it is issued, so later changes never rewrite a sent invoice. It can be printed or downloaded as a CSV that is safe to open in a spreadsheet. The admin API lists invoices and marks them paid. |
| **Try it** | `npm run demo` creates a sample agency and prints its key. |

## New in 26.0: what an offer suits, and tickets in the phone's wallet

| | |
|---|---|
| **Good for** | A provider ticks what an offer suits: halal food, a vegetarian option, wheelchair access, children, a woman host. Travellers switch these on as chips under the search; every chosen one must hold, and the choice stays in the address so a filtered search can be shared. The offer page lists them with "as stated by the host" and a hint to ask in the chat when it matters. The API takes `?suits=halal,kids`. Nothing else can be claimed. |
| **Google Wallet** | With `GOOGLE_WALLET_ISSUER_ID` and a service-account key file (`GOOGLE_WALLET_KEY_FILE`), a confirmed ticket gets "Add to Google Wallet": a signed save link with the same QR code the provider scans, the date, guests and what is paid on the day. Google keeps the pass, so it carries no booking link and no part of the booking secret. |
| **Apple Wallet** | With `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, the Pass Type ID certificate and key and Apple's WWDR certificate (`APPLE_PASS_CERT`, `APPLE_PASS_KEY`, `APPLE_WWDR_CERT`), Apple devices get "Add to Apple Wallet": a signed `.pkpass` that shows on the lock screen near the time and place of the visit. It is signed with Node's own crypto; OpenSSL accepts the signature. |
| **Polish** | The compact search bar keeps the date readable on tablets; the provider's feature checkboxes sit in a tidy grid. |

## New in 25.0: deposits, SilkRoad credit and WhatsApp

| | |
|---|---|
| **Pay a deposit now, the rest on the day** | A provider can let travellers pay 20, 30 or 50% online and the rest in person. The deposit always covers SilkRoad's, the hotel's and the partner's shares, so only the provider's own money waits for the day. The booking page, the ticket and the provider's ticket scanner all show what is collected on the day, and the traveller is told never to transfer it in advance. Payouts count only the part paid online. Cancelling in time refunds the deposit as usual. The sample transfer allows 30%. |
| **SilkRoad credit** | A day after a paid visit, the traveller gets 3% of what they paid as credit (money due in person counts once the provider has scanned the ticket) on one card per e-mail address, valid for a year after their latest visit, and an e-mail with the code. It is spent like a gift code. Refunded, resold or e-mail-less bookings earn nothing; each visit counts once. The booking page shows the credit coming. |
| **WhatsApp news** | With `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` and an approved template (`WHATSAPP_TEMPLATE`, three values: offer, what happened, link), travellers can tick "send booking updates to WhatsApp". Only they get messages: paid, confirmed, declined, cancelled, refunded and the reminder. |
| **Polish and safety** | The home page headline stays readable on tablets and small laptops, and the search bar no longer cuts off the date. Provider pages show their header links at every width. The provider assistant's text box makes room when its column is narrow. The income chart is one control: arrow keys, Home and End walk the days and a screen reader reads each one; a finger or pointer anywhere over a bar shows it. A broken or old link opens a page with a heading and a way back instead of a bare error. A vulnerable copy of `cross-spawn` (under the MCP SDK) was updated; `npm audit` reports nothing. |

## New in 24.0: terms, privacy, a guarantee and a help centre

| | |
|---|---|
| **Public documents** | Terms of use, a privacy notice and the SilkRoad guarantee in Uzbek, English and Russian, at `/?sahifa=terms`, `privacy` and `guarantee`. The numbers in them (payment hold, decision hours, free cancellation, commissions, data retention) come from the running system, so the text never disagrees with what the platform does. Other languages show the English text and say so. |
| **Draft until checked** | Every document says it is a draft until a lawyer has reviewed it and `LEGAL_REVIEWED=1` is set. The operator's name, address, INN and support contacts come from `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_INN`, `SUPPORT_EMAIL`, `SUPPORT_PHONE`, `SUPPORT_TELEGRAM` and `DATA_LOCATION`; nothing is shown that was not set. |
| **Help centre** | `/?sahifa=help`: searchable questions for travellers and for providers, and a form to write to support with a topic and an optional booking link. Card numbers and contacts are removed from the text. Each request goes by e-mail to the support address and appears in a new "Yordam" tab of the console, with a count of open requests. |
| **On every page** | The footer links to help, the guarantee, the terms and privacy. |

## New in 23.0: entry tickets and transfers

| | |
|---|---|
| **Entry tickets** | A new kind of offer, "Entry ticket", is linked to a historic site. Each site page shows its tickets first, bookable for a time with a QR ticket shown at the entrance, through the same calendar, payments and check-in as any offer. Ticket offices, museums and operators sell them; the sample data shows a Registan ticket. |
| **Transfers** | A transfer is sold per vehicle along a route (from, to, both regions) with a number of seats. Travellers choose cars, passengers, a pickup address and a flight number; the booking checks that the passengers fit and the provider sees the trip details on the booking. Site pages show transfers arriving in that city. |
| **In the trip assistant** | Plans now put the entry ticket right after its site and the transfer at the start of the day of moving between cities. |

## New in 22.0: teams and sales channels for tour companies

| | |
|---|---|
| **Team accounts** | The owner invites managers and guides by e-mail. A **manager** runs bookings, offers, messages, reviews and advertising texts; money, plans, bank details, sign-in secrets and the team stay with the owner. A **guide** sees only the visits assigned to them (without prices or income), checks their tickets and writes to those guests. No shared passwords: members join with a one-time link and later ask for a sign-in link to their own e-mail (valid 30 minutes). Removing a member signs them out everywhere. |
| **Who leads each visit** | On every booking the owner or a manager picks the guide; the guide gets an e-mail with the date, time, group and offer. |
| **Sales channels** | A new page shows the partners connected through the OCTO standard (tour operators, hotels, booking sites such as GetYourGuide or Viator once they sign a contract), their share, what each sold for this provider, the bookings made directly, and a switch per offer to share it with partners or not. One calendar feeds all channels, so nothing is sold twice. |

## New in 21.0: a trip assistant and reviews travellers trust

| | |
|---|---|
| **Trip assistant** | "3 days in Samarkand and Bukhara with kids" becomes a day-by-day plan: historic sites, real bookable offers, how to get between cities (Afrosiyob train times in general terms) and practical tips. With Claude it reads any request in any language and explains each choice; without AI, rules understand days, cities, interests and children in all ten languages (Russian city endings included). Only offers on sale and sites we know can appear. A plan can be shared as a link. |
| **Reviews in detail** | Guests rate the host, value for money and "as described" besides the stars, and can add up to four photos (hidden GPS removed). Offer pages show the score spread, the detail scores, guests' photos, and, with AI, a fair summary of what guests say, made again as reviews grow. |
| **Reviews in every language** | Any review and the host's reply can be translated into the reader's language with one tap; translations are kept. |
| **Host replies** | Hosts answer reviews in public from their inbox, unanswered first; contacts are refused. |

## New in 20.0: photos, videos and places in the chat

| | |
|---|---|
| **Photos and videos** | Both sides can send up to six photos or videos at once, with a caption that is translated like any message: a host shows the courtyard and the workshop, a guide the route, a traveller their group. Choose files, paste or drag them in; each shows a preview and an upload bar before it goes. Photos are made smaller on the phone (longest side 1 920 px); videos can be up to 40 MB and 3 minutes and get a still picture. In the chat, one photo shows large, two side by side, more in a grid; a tap opens them full screen with swiping. Videos stream and can be scrubbed on phones. |
| **Exact place** | "Share a location" sends the phone's current position or a point tapped on the map, with a note such as "the main gate". The other side sees a map with the pin and buttons for directions in Google Maps, Yandex and 2GIS. |
| **Privacy** | Phones write the GPS position into photos and videos. It is removed before anything is stored: from JPEG, PNG and WebP, and from the movie header of MP4 and iPhone MOV files, without touching the picture. Files get unguessable names, belong to one conversation, can be used in one message, and are deleted with the conversation or after a day if never sent. |

## New in 19.0: chat in every language

| | |
|---|---|
| **Write to anyone** | A traveller can write to a host, a guide or a tour company from their profile, from an offer or from an advertisement. A name, an e-mail and the first message are enough: no account, no app. The same traveller and provider keep one conversation. |
| **Each side in its own language** | The traveller reads and writes in their language; the provider in the language they choose (Uzbek by default). Every message is translated for the reader, marked "translated from …", and the words as written are one tap away. Any message can also be shown in any of the ten languages, and either side can change their language at any time. |
| **Ready phrases** | "How much does it cost?", "Are you available on that date?", "Where do we meet?", "Yes, I am available that day", "Thank you!" and more are exact in all ten languages, with or without AI. |
| **Live, with read receipts** | New messages appear without reloading on both sides; the sender sees ✓✓ when the other side has read it. Messages can be listened to. If a message is not read, an e-mail goes out, at most one per 15 minutes, with a link that opens the chat on any device; a signed-in traveller sees all conversations in My bookings. |
| **Safe** | Phone numbers, links and card numbers are hidden before translation and marked, so payment stays on the platform. The provider never sees the traveller's e-mail. A provider can close a conversation; the traveller then cannot write again. Requests from advertisements now open a conversation, so advertisers answer in the chat. |
| **The provider's inbox** | Conversations sit at the top of "Xabarlar": the list and the open conversation side by side on a computer, one at a time on a phone, with the traveller's language, offer, date and group size, unread counts, ready answers and voice. |

## New in 18.0: maps, provider profiles, guides and paid advertising

| | |
|---|---|
| **Maps everywhere** | Every historic site, provider profile and offer has a map with directions in Google Maps, Yandex and 2GIS. Map pictures (OpenStreetMap) and address search come through this server and are kept on disk, so no third party sees who looks at which place, and only Uzbekistan is served. A home is shown only as an area of about 1 km until a guest books; offices of guides and tour companies can be exact. |
| **Profiles for hosts, guides and tour companies** | Two new kinds of provider: licensed guides and tour companies. A profile shows photos (up to 8), years of experience, services with prices per hour, day, person, group or tour, languages, the historic sites and regions served, the address on a map, ratings and offers. An administrator marks a licence number as checked. |
| **"Who can guide you here"** | Each historic site page lists the guides and companies who work there, and a directory (Guides) can be filtered by region, kind and language. Travellers write through the platform; phone numbers and links are hidden and the answer arrives by e-mail in their language. |
| **Paid advertising** | 14 days free (once), then 1 week 39 000, 1 month 119 000, 3 months 299 000 or 1 year 990 000 so‘m, paid with Click, Payme or Octo. Paid days are always added to what is left; nothing renews by itself, and a reminder arrives three days before the end. Advertisements are always marked "Ad", rotate fairly every day and can be stopped by the administrator with a reason. Contact details (phone, Telegram, website) open only while advertising, after a tap. |
| **Numbers for each profile** | The provider sees profile views, contacts (details opened and messages), bookings, guests, income, advertisement views and clicks, compared with the period before and day by day. The administrator has new Profiles, Advertising and Heritage tabs with every provider's numbers, totals by kind, CSV export, licence checks and advertising revenue, which is now part of the investor numbers. |

## New in 17.0: heritage for tourists, tour firms, makers and investors

| | |
|---|---|
| **Live group tours** | A guide taps "Lead a group tour" and shows a code and QR. Every traveller's phone follows the guide's stops, time of day and camera, and reads each stop aloud in that traveller's own language: one guide, a group speaking ten languages. Nothing is installed and nothing is stored; rooms close after four idle hours. |
| **3D tour on any website** | Each site page gives tour companies a one-line code to embed the 3D model, the tour and the AI guide in their own website, with a link back to the full page. |
| **Day, sunset and night** | The models can be seen in daylight, at sunset or at night with warm floodlights, like Registan in the evening. Numbered points on the model take you to each stop. |
| **Heritage passport** | Finishing a tour earns a stamp; tapping "I'm here" next to the monument earns a gold one (checked against the location, kept only on the phone). |
| **Chor Minor** | A seventh site: the four-towered gatehouse in Bukhara (1807). |
| **Numbers** | Views, tours started and finished, guide questions, AR, clicks to offers, group tours and embeds per site, counted once per visitor and half hour without personal data. The administrator sees them next to the investor numbers; makers see the sites of their regions in their analytics. |

## New in 16.0: historic sites in 3D and AR

| | |
|---|---|
| **3D reconstructions** | Six sites in Bukhara, Khiva and Samarkand as interactive 3D models: Kalon Minaret, the Samanid Mausoleum, Kalta Minor, Gur-e-Amir, Bibi-Khanym and Registan. Turn them with a finger, the mouse or the keyboard. Three show another moment in time: Kalta Minor as planned (about 70 m), Bibi-Khanym before restoration and Registan in 1420. The models are schematic and say so: shape and proportion, not survey drawings. |
| **AR with the phone camera** | On Android (WebXR) the model is placed on the floor or a table, at table size or real size. On iPhone and other phones the camera picture shows the monument standing in front of you, steered by the gyroscope. |
| **Virtual tour with an audio guide** | Each site has 4–5 stops; the camera flies to each one while the guide reads it aloud in the visitor's language, using the device's own voices. Texts are written by hand in Uzbek, English and Russian and translated once by AI into the other seven languages, then kept. |
| **AI historical guide** | Ask anything about the site in any of the 10 languages. With Claude the guide answers from our notes plus well-established history, marks legends as legends and stays on the topic; without AI it answers from the notes. |
| **Listen on every offer** | Each offer page can be read aloud, and links to the historic sites in the same region; each site page shows the local experiences nearby, so sightseeing leads to bookings. |

## New in 15.0

| | |
|---|---|
| **Month calendar** | A whole month at a glance on every offer: which days have room and from what price. Works with the keyboard (arrows by day and week) and a screen reader. |
| **Ask before booking** | A traveller asks the maker a question; phone numbers and links are hidden, the answer arrives by e-mail in the traveller's language. |
| **The maker's inbox** | One "Messages" tab for questions before booking and booked guests who wrote last, with a count, voice alerts and replies in place. |
| **Maker profiles** | A photo, a short story in Uzbek (translated for travellers when AI is on) and the languages spoken, on the maker's page and every offer. |
| **Guest sign-in** | Travellers sign in with a 6-digit e-mail code to see every booking and their saved offers on any device. No password, and no hint whether an address has bookings. |

## New in 14.0: protection from scams, and a live console

| | |
|---|---|
| **No paying outside the platform** | Cards, accounts, links, e-mails and @handles are hidden in messages before translation; requests to pay in cash or by transfer are flagged to the reader and the administrator. Offers cannot carry contacts, and every e-mail and booking page says how to tell us from a scammer. |
| **Fresh sign-in for money and codes** | Changing the bank account, phone, e-mail, passkeys or backup key needs a sign-in from the last 15 minutes or a new confirmation (passkey, e-mail code, backup link). The owner is told at once; a new bank account receives nothing for 72 hours. |
| **Names that cannot pose as us** | No "SilkRoad Support", "Payme", look-alike letters or hidden characters in provider or guest names. |
| **Scam reports from both sides** | One tap on the booking for the guest and for the provider. |
| **Console at `/admin`** | Tabs for overview, statistics, money, providers, activities and operations. By day, week, month or year: tourists who came, who booked, who made contact and did not book (and why), by activity, region and provider, with CSV export. Numbers refresh by themselves. |
| **Verification** | A queue with what speaks for and against each provider, bulk approval, and automatic verification that can be switched on or off with its own rules. Only verified providers are paid. |
| **New activities without a release** | Add an activity with names in ten languages; providers can choose it and travellers find it in search at once. |

## New in 12.0

| | |
|---|---|
| **Gift vouchers** | Anyone can buy a visit as a present (`/?gift=1`), from 50,000 to 20 million so‘m, valid 12 months. The buyer gets a printable gift card by e-mail. The code pays all or part of one or more bookings; the balance is taken only when a booking is paid, so it can never be spent twice, and a refunded booking gives it back. |
| **Booking updates in Telegram** | A guest taps one button and gets updates for that booking in Telegram, in their language. Needs `TELEGRAM_BOT_TOKEN` and `TELEGRAM_BOT_NAME`. |
| **Regional demand report** | In `/panel`, one printable page per region for a hokimiyat or tourism department: searches, unmet demand, what and when people looked for, offers, bookings and income (only where three or more makers earned). |
| **Payouts through the bank** | Makers enter their 20-digit account and bank code (MFO). `/admin` lists what each is owed, exports it as a CSV for the bank, and records the whole list in one step once the bank carried it out. |

## New in 11.0

| | |
|---|---|
| **Theme pages** | "Crafts of the Silk Road", "Taste of Uzbekistan", "Village life", "Fergana Valley", "Two hours or less". Each has its own page for search engines and shared links, in ten languages, and fills itself as makers join. |
| **Paid promotion** | A maker can pay 99,000 so‘m for a week at the top of matching searches. Promoted offers always carry a "Promoted" label, and at most two go first. Counted as platform revenue. |
| **Give 10%, get 10%** | A guest who paid gets a code to share. Friends book 10% cheaper; for each friend who pays, the guest receives a 10% code for next time. Never for booking with one's own code. |
| **Groups and private visits** | A school, company or tour group asks for a price. The maker answers with a time and one total in the cabinet; the guest books that quote, and it is confirmed as soon as it is paid. The guest's e-mail stays hidden from the maker. |

## New in 10.0

| | |
|---|---|
| **Found in search and in shared links** | Each offer page carries its title, description, picture, price and rating for search engines and for previews in Telegram, WhatsApp and Instagram, in ten languages. A sitemap lists every real offer; bookings and private pages are kept out. |
| **Promo codes** | For hotels, guides, bloggers and campaigns, with a limit and an end date. The platform pays the discount from its own share, so a maker earns the same. `/admin` shows what each code brought and cost. |
| **Winning back unfinished bookings** | One e-mail when a hold ran out unpaid and the place is still free. The link really works: the guest gets a fresh half hour. |
| **After the visit** | One e-mail asking for a review, with three more experiences nearby. |
| **Instant confirmation** | A maker can confirm every paid booking at once; the guest gets the ticket immediately. |

## New in 9.0

| | |
|---|---|
| **Resellers (OCTO standard)** | Tour operators, hotels, apps and booking sites sell offers through the open [OCTO](https://docs.octo.travel) API at `/octo`, each with its own key and share. Makers choose which offers may be resold. |
| **Paid add-ons** | Transfer, lunch, the finished piece packed for travel, photos: per person or per group. |
| **Booking box for the maker's own website** | One code to paste; payment opens in a new tab. |

Plans for what comes next: [docs/ROADMAP.md](docs/ROADMAP.md).

## New in 8.0

| | |
|---|---|
| **Live everywhere** | Places, offers, bookings, the demand panel and the impact page update on an open screen by themselves. The stream says only that something changed; nothing personal travels in it. |
| **Instant search** | Results follow every keystroke in ten languages, with counts per activity and region, quick days, a price limit and a shareable address. When a day is full, the nearest free days are offered. |
| **Next free time** | Every card shows when you can really go, how many places are left and what it costs then. |
| **Prices that move** | Providers set weekend, last-minute and group prices and see the result before saving. One formula serves the server and the browser, and a higher price never applies without a new yes. |
| **Waiting list** | A guest who found a full time is written to once, first come, first served. The provider sees how many wait and opens places with one tap. |
| **Provider's day** | Coming visits with the time left to each, filters and search in bookings. |
| **Photos on the whole screen** | Swipe, arrow keys or buttons. |

![Instant search](docs/screenshots/search.png)

## Since 7.0

| | |
|---|---|
| **Letters of intent** | Makers, hotels and partners read and sign a letter at `/hamkor`, with a price and the commission they would accept. An administrator calls and confirms it. Only confirmed letters are counted. |
| **Live stage** | `/stage` puts the traveller, the provider and the public result on one screen for a pitch. They are really connected. Uzbek or English, works with a presentation clicker, demonstrations only. |
| **Public demonstration** | `render.yaml` puts a clearly marked demo with sample data on a public address. It refuses real payment keys. |

![The live stage](docs/screenshots/stage.png)

## Since 6.0

| | |
|---|---|
| **Click** | A third payment company next to Octo and Payme, with automatic refunds. |
| **One payment for a trip** | Pay every host at once. If one cannot accept, only that part goes back. |
| **Finding the door** | Exact address, map and phone, shown only to a confirmed guest. |
| **E-mail** | Receipts, confirmations, reminders, "find my booking" and sign-in links, in ten languages. |
| **Own currency** | Approximate prices by the Central Bank's daily rate. Payment is in so‘m. |
| **Impact page** | `/impact` shows publicly how much reached local families. |
| **Investor numbers** | Funnel, take rate, retention and monthly results in `/admin`, from real payments only. |
| **Launch check** | `npm run doctor` tests a real installation from the outside. |
| **Two-step administration** | Codes from an authenticator app. |

## Also in the system

| | |
|---|---|
| **PostgreSQL** | Every rule that protects money or places is enforced by the database as well as the code. |
| **Real payments** | Octo and Uzum Checkout (Visa, Mastercard, Uzcard, Humo), Click and Payme, with refunds, plans and a payout ledger. |
| **Trip planner** | A route built only from places that are really free, reserved as a whole or not at all. |
| **Passkeys** | Providers sign in with a fingerprint, face or PIN. There are no passwords to steal. |
| **Administration** | Verified hosts, reports, suspension, refunds, payouts and an audit log that cannot be edited. |
| **Trust** | Host profiles with reply times, verified badges, an answer deadline with automatic refund. |

<table>
<tr><td><img src="docs/screenshots/plan.png" alt="Trip planner"></td><td><img src="docs/screenshots/trip.png" alt="A reserved trip"></td></tr>
<tr><td><img src="docs/screenshots/listing.png" alt="Listing page"></td><td><img src="docs/screenshots/host-page.png" alt="Host profile"></td></tr>
<tr><td><img src="docs/screenshots/assistant.png" alt="AI Business Assistant with daily tasks"></td><td><img src="docs/screenshots/analytics.png" alt="Revenue analytics"></td></tr>
<tr><td><img src="docs/screenshots/account.png" alt="Passkeys, devices and payouts"></td><td><img src="docs/screenshots/admin.png" alt="Administration console"></td></tr>
<tr><td><img src="docs/screenshots/impact.png" alt="Public impact page"></td><td><img src="docs/screenshots/home-dark.png" alt="Home page in the dark theme"></td></tr>
</table>

## Run it

You need [Node.js 24+](https://nodejs.org) and [PostgreSQL](https://www.postgresql.org/download/) installed (tested on 18).

```bash
npm install
npm run db:local   # a private database for this project: own folder, port and random passwords
npm start
```

Open <http://localhost:4321> (travellers), `/mezbon` (providers), `/panel` (demand) or `/qr` (hotel codes). The first start adds clearly marked sample data. For `/admin`, set `ADMIN_KEY` in `.env`.

| Command | Purpose |
|---|---|
| `npm run demo` | A complete pitch demo with a month of sample activity, in its own database, on port 4322. Open `/stage` to present |
| `npm test` | All tests, on a real PostgreSQL |
| `npm run dev` | Start and restart on changes |
| `npm run check` | Syntax check |
| `npm run db:stop`, `npm run db:reset` | Stop or delete the local database |
| `npm run backup -- --verify` | Back up, then prove the backup restores |

Without a Claude key the app runs in **demo mode**: facts are extracted by rules and text comes from templates. All settings are explained in [.env.example](.env.example).

## Put it online

`compose.yaml` runs PostgreSQL, the app and Caddy (automatic HTTPS) on one server:

```bash
cp .env.example .env      # fill in SITE_DOMAIN, passwords, ADMIN_KEY and payment keys
docker compose up -d
npm run doctor            # says what is ready and what is not
```

The server refuses to start in production without HTTPS and an admin key. Step by step, in Uzbek: [docs/LAUNCH.md](docs/LAUNCH.md). Run `npm run backup` daily from a scheduler, and store the copies somewhere else.

### A public demonstration

[Deploy to Render](https://render.com/deploy?repo=https://github.com/GiyosjonJumayev/mezbonAI) reads `render.yaml` from the main branch. It is meant for showing, not for guests: every page says it is a demonstration, search engines are told not to index it, only test payments work, and Render deletes free databases after 30 days. Not yet tried on Render itself.

## Payments

Guests pay on the payment company's own page. Card data never reaches this server.

| | Octo | Uzum Checkout | Click | Payme |
|---|---|---|---|---|
| Cards | Visa, Mastercard, Uzcard, Humo | Visa, Mastercard, Uzcard, Humo | Uzcard, Humo | Uzcard, Humo |
| How a payment is trusted | The server asks Octo itself; amount and id must match | The server asks Uzum itself (callbacks are unsigned); amount and order must match | Signed Prepare and Complete calls | Payme calls with its own key |
| Address to register | sent with each payment | `https://your-domain/pay/uzum` | `https://your-domain/pay/click` | `https://your-domain/pay/payme` |
| Refunds | automatic, whole or part | automatic, whole or part, same key on every retry | automatic, whole, within the month | made in Payme's cabinet, recognised automatically |
| Whole trip in one payment | yes | yes | no | no |

Step-by-step connection guide in Uzbek: [docs/TOLOVLAR.md](docs/TOLOVLAR.md).

Set the keys of at least one company in `.env`. Test payments switch off as soon as one is set.

- Money goes back when the provider declines, when the guest cancels 24 hours or more ahead, when nobody answers within 24 hours, when the place is already gone, or when a booking was paid twice.
- A provider's money becomes available after check-in, or a day after the visit. Payouts are **recorded** by an administrator after a bank transfer. The server itself never sends money.

## Business model

| | Free | Pro | Business |
|---|---|---|---|
| Price per 30 days | 0 | 149 000 UZS | 490 000 UZS |
| Commission on new bookings | 12% | 8% | 6% |
| Listings on sale | 3 | unlimited | unlimited |
| AI assistant messages per day | 15 | 100 | 300 |
| Revenue analytics | 30 days | 1 year, by listing, channel and language, CSV | same as Pro |
| Market intelligence | | | price benchmarks, unmet demand, tips |

Prices and limits are placeholders to test with real providers: change them in `src/domain/plans.mjs`. Plans never renew by themselves. Upgrading credits unused days.

## How it is built

```
src/main.mjs          starts everything; refuses unsafe settings
src/config.mjs        the only place that reads the environment
src/app.mjs           joins domain, notifications and HTTP
src/db/               PostgreSQL access, transactions, numbered migrations
src/domain/           the rules: accounts, catalog, availability, pricing, waitlist, bookings, trips, plans, insights, metrics, partners, stage, assistant, admin, push, mail, rates
src/payments/         bills, refunds and payouts; Octo client; Click SHOP API; Payme Merchant API
src/ai/               Claude, and the rule-based Uzbek engine used without it
src/http/             security checks, routes, live streams, static files
src/adapters/         Telegram bot, MCP server for AI assistants
public/               pages in plain JavaScript modules, no build step
test/                 every test gets its own fresh PostgreSQL database
```

- **Layers point one way:** HTTP, Telegram and MCP call the domain; the domain calls the database. Nothing in the domain knows about HTTP.
- **Transactions:** selling, moving and paying for a place queue on its listing, so two guests cannot buy the last one. Deadlocks are retried. Notifications go out only after the data is saved.
- **Two database accounts:** migrations run as the owner; the server works with an account that can only read and write rows, and can only add to the audit log.

Runtime dependencies: `pg`, `nodemailer`, the Anthropic SDK, the MCP SDK, `@simplewebauthn/server`, `zod`, `qrcode` and `web-push`.

Security measures and how to report a problem: [SECURITY.md](SECURITY.md).

## Connect an AI assistant (MCP)

With the server running, add this to your MCP client. It can search, plan a trip, check places and hold a booking. It can never pay.

```json
{ "mcpServers": { "silkroad": { "command": "node", "args": ["/path/to/mezbonAI/src/adapters/mcp.mjs"] } } }
```

## What has been checked

- 206 automated tests on PostgreSQL 18: rules, payments, simultaneous use, security, HTTP, MCP and Telegram.
- Page views in real Microsoft Edge (light, dark, and a 320-pixel phone): 87 in version 6, and the new or changed pages since (73 views in version 8): no axe-core accessibility problems, no sideways scrolling and no console errors.
- Sign-up, passkey sign-in and sign-out, trip planning and reservation, test payment, receipt, meeting point, refund, administration, signing a letter, the whole live stage, live places and prices, and the waiting list were driven in Edge.
- The Central Bank rate feed was read live.

## What still needs the outside world

- **Payment contracts.** Octo, Click and Payme follow their published documentation and were tested against local stand-ins, not their live services. You need a merchant contract, keys and their own acceptance test.
- **The container setup** (Docker, Caddy) could not be run on the development computer. CI starts the container.
- **The Claude path** is tested against a stand-in server, not yet against the live API. Without a key, the assistant and the trip wish understand a fixed set of phrases.
- **A letter of intent** is not a contract. The signature is a typed name with a saved copy of the text, not a qualified electronic signature.
- **Push, Telegram and e-mail** are tested with stand-ins. They need HTTPS, a bot token and a mail server.
- **Listing artwork** is generated. Real photos must come from providers.
- **Speech recognition** is the browser's own. It needs Chrome and internet, and sends audio to the browser vendor.
- **Translations** have not been reviewed by native speakers.
- **Guide certificates and the verified badge** depend on an administrator really looking at documents. There is no registry check.
- **Overnight stays** are not supported. Guesthouses can sell experiences such as dinners or workshops.
- **Wallet passes** were checked with self-made certificates, not with Apple's and Google's live services. They need an Apple Developer account (Pass Type ID) and a Google Wallet issuer account.
- **"Good for" features** are what providers say. Nobody checks a kitchen or a ramp.
- **GetYourGuide, Viator and Klook** are not connected. There is a neutral export at `/feeds/products.json`.
- **The waiting list**, win-back, after-visit, referral reward and group quote e-mails work only with a mail server.
- **The OCTO API** follows the published core specification and was tested with this project's own tests, not yet with a real reseller. GetYourGuide and Viator need their own certification.
- **Payout list format.** The CSV has account, MFO, recipient and amount; your bank may want its own column order. Banks with an API can later replace the file.
- **Gift vouchers** are a prepayment: check with an accountant how to book and tax them.
- **Reseller money** arrives on a monthly statement. Do not pay makers their part of a reseller sale before the reseller has paid.
- **Text search** looks through the offers the page has loaded (up to 200).
- **One server process.** Live events and rate limits are kept in memory. Running several copies needs a shared store.
- **Law.** Contracts, taxes, fiscal receipts and Uzbek rules on storing citizens' personal data in the country need a lawyer before launch.

## Credits

Interface font: [Onest](https://github.com/simpals/onest), SIL Open Font License ([text](public/fonts/OFL.txt)).
