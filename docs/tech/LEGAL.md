# Legal texts

Product context: [../PRODUCT.md §10.4](../PRODUCT.md#10-weak-spots--risks). Texts: `src/screens/legal/index.tsx` (German only, binding), routes `/legal/imprint|privacy|terms|partners`. Status: drafted with the owner 2026-11-26, **not yet checked by a lawyer**.

## Decisions (owner, 2026-11-26)

- Operator: Felix Kinze & Leon Trepesch GbR (not registered as eGbR), USt-IdNr. DE463435130. Editor under § 18 Abs. 2 MStV: Felix Kinze.
- Server and web: Hetzner (Germany), same VPS for both.
- Minimum age 14; under 18 needs parental consent (§ 107 BGB). **Nothing relies on consent** (Art. 6 Abs. 1 lit. a), so Art. 8 DSGVO (parental consent under 16) never applies: features run on lit. b, device storage and push on § 25 Abs. 2 Nr. 2 TDDDG, crew signals on lit. f with an off switch. Keep it that way: a feature that needs consent (analytics, ads, marketing mail) needs an age check first.
- Third-party data is credited in the Impressum under "Quellen": map data and imported opening hours (© OpenStreetMap-Mitwirkende, ODbL; imported hours also say "Zeiten: OpenStreetMap" on the place page until someone edits them), weather (DWD), timetable (DELFI e.V. via GTFS.DE, CC BY 4.0; live data CC BY-SA 4.0), stock photos (Wikimedia Commons).
- Pictures are copied to our own storage; clients never load third-party image hosts ([DATA_MODEL.md](DATA_MODEL.md#images)).
- Location ("In der Nähe", the map's locate button) is used on the device only: never sent to our servers, never stored ([ARCHITECTURE.md](ARCHITECTURE.md#location)). Basis: § 25 Abs. 2 Nr. 2 TDDDG, no consent. Privacy text § 12 says so. "Mein Standort verwenden" in the home sheet sends the position once to our own transit server (not stored); § 12 says so. Activating a deal sends the position once to our server to check the guest is within 150 m of the venue; not stored; privacy text § 9 says so (2026-11-27).
- Retention: plans + votes 90 days, rounds 1 day after the event, rate-limit counters 1 day, redemptions, visits and audit log 3 years, closed reports 6 months.

## Reports

"Stimmt was nicht?" replaces the old mailto ("Inhalt melden"): an entry in the ··· menu at the top right of event and place pages (`reportItem` in `src/components/legal.tsx`) opens a form (`src/components/report-sheet.tsx`). It is the DSA Art. 16 notice mechanism and the way to flag wrong facts. Backend: `convex/reports.ts`, rules in `convex/lib/report.ts`.

- **Reasons** (fixed): Fällt aus and Zeit falsch (events), Öffnungszeiten falsch (places), Ort/Adresse falsch, Preis falsch, Awareness-Angabe stimmt nicht, Unangemessen oder illegal. A short note is optional (500 characters).
- **"Unangemessen oder illegal" is the DSA notice:** the written reason is required and an email is optional. With an email we confirm receipt by mail (Art. 16(4); skipped silently without `RESEND_API_KEY`), at most 3 a day per address (the address is anyone's: only a salted hash of it sits in the rate-limit counter for a day; over that the report still counts, the mail is skipped). The decision (Art. 16(5)) is mailed by hand from hallo@mitda.de **before** pressing "Erledigt", because closing clears the address.
- **No account needed.** 5 reports a day per account, or per IP when signed out (`POST /report`, as the guest vote: only a salted hash of the IP, kept in the rate-limit counter for a day).
- **Stored** (`reports`): kind + id of the item, reason, note, the email (DSA notices only), the reporter's user id if signed in, status, who closed it and when.
- **Who sees it:** admins see everything in the queue. A venue sees open reports about its own places and events on its activity page, never DSA notices, never the email or the reporter.
- **Missing hours.** On a place without hours, "Öffnungszeiten nachschauen" opens the maps app and posts a `noHours` report (no note, not in the form). Each device sends it once per place (`mitda.noHours` in `src/utils/guest.ts`, newest 40); the server keeps at most one open per place and drops repeats before the rate limit. Back in the app, a "Danke!" sheet appears, only when a notice went out.
- **Nothing is hidden automatically.** An admin looks, acts through the normal tools (edit, hide), then closes the report; closing is in the audit log (`admin.report.resolve`).
- **Retention:** the email is cleared when the report is closed; closed reports are deleted after 6 months (daily cron); account deletion removes the reporter link and the email. Open reports stay until an admin closes them.

## What the texts cover, and why

| Rule | Where |
|---|---|
| § 5 DDG, § 27a UStG, § 18 Abs. 2 MStV | Impressum |
| DSA Art. 11/12 contact points | Impressum |
| DSA Art. 14 (moderation in T&Cs), 16 (notice: "Stimmt was nicht?", see [Reports](#reports)), 17 (reasons) | Nutzungsbedingungen §9, Partnerbedingungen §6. Art. 20–28 don't apply (small enterprise, Art. 19). |
| § 5b Abs. 2 UWG ranking transparency, labelled ads | Nutzungsbedingungen §5 |
| P2B regulation (EU 2019/1150): ranking (Art. 5), reasons before restriction (Art. 4), 30 days notice to terminate, ≥15 days notice of changes (Art. 3), own content (Art. 7), data (Art. 9). Art. 11/12 don't apply (small enterprise). | Partnerbedingungen |
| Art. 13 DSGVO, Art. 21 objection set apart | Datenschutz |
| No Widerrufsbelehrung: free, and data is used only to provide the service (§ 312 Abs. 1a S. 2 BGB) | — |
| No ODR link: the EU platform was shut down in July 2025 | — |

## Open before launch

- [x] Address and phone in `OPERATOR` (2026-11-26).
- [ ] Mailbox hallo@mitda.de must exist and be read (it's the DSA contact point and the report address).
- [ ] Sign the processing agreements (Art. 28 DSGVO) and the standard contractual clauses the text claims: Hetzner (AVV in the console), Resend (DPA), Expo (DPA). If one of them is DPF-certified, the text may cite the DPF instead.
- [ ] Server log retention ≤ 7 days (reverse proxy and Convex), as the privacy text promises.
- [ ] OpenFreeMap: check its privacy terms, or self-host the tiles and drop the paragraph.
- [ ] Ask for consent to changed Nutzungsbedingungen in the app (the text promises it); not built yet.
- [x] Transit ("Wie komm ich heim?"): home on the device, position sent once for "Mein Standort verwenden", and the night reminder (rounded home, push token, APNs) are in privacy text § 12 (2026-11-27).
- [ ] Reports: the privacy text got a paragraph in §2 (2026-11-26); have the lawyer check it, and whether the form must also ask for a name and a good-faith statement (DSA Art. 16(2) lit. c/d; the old mail template did, the form asks only for reason and optional email).
- [ ] Presse & Posts ([LINKS.md](LINKS.md)): ask the lawyer whether showing a copied preview picture of a press article or a social post next to its link is fine (link previews are common, but the picture is someone else's work), and whether the headline alone stays within § 87f UrhG. Until then: take a picture down on request ("Bild zeigen" off, or remove the link).
- [ ] Alcohol deals are shown (titles, not details) to people of unknown age, in an app for 14+: ask the lawyer about § 6 Abs. 5 JMStV (alcohol ads must not target or particularly address minors). The cheap fallback is to show the alcohol-free variant until the age is known ([AGE.md](AGE.md#open)).
- [x] Review 2026-11-27: ranking text in Nutzungsbedingungen §5, Partnerbedingungen §9 and Datenschutz §6 now lists every input `convex/lib/rank.ts` uses (the "Nach Zeit" switch it promised is gone since Entdecken v4); Datenschutz names report mails (Resend) and link previews; account deletion clears the user's name from their plans; the rate-limit cleanup no longer stalls on long-lived keys.
- [ ] The start-page cookie (`mitda_seen`, [SITE.md](SITE.md)): it only remembers that this browser has been in the feed, so `mitda.de/` opens the feed next time. The privacy text lists it under the device storage as necessary (§ 25 Abs. 2 Nr. 2 TDDDG); have the lawyer confirm that a preference like this qualifies, or ask before setting it.
- [ ] "Wie war's?" ([VISITS.md](VISITS.md)): the privacy text must name this data before launch: where an account probably was on which night (`visits`), the rating it gave, and the two hints the app records for it (tapped "In den Kalender"; the phone was near the event, decided on the device, the position is never sent). Basis: lit. b for the question and the ranking; the crew line ("Lena fand's super") on lit. f with the `crewVisible` off switch, as the crew signals already are. Retention 3 years, deleted with the account. Also the morning push, and that "Fand nicht statt" files a report.
- [ ] Lawyer review of all four texts.
