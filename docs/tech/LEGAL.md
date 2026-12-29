# Legal texts

Product context: [../PRODUCT.md §10.4](../PRODUCT.md#10-weak-spots--risks). Texts: `/manage/admin/legal`, the first versions in `convex/lib/legalTexts.ts` (German only, binding; pages: `src/screens/legal/doc.tsx`), routes `/legal/imprint|privacy|terms|partners|giveaways`. `/legal/credits` (Einstellungen → "Danke") shares the page layout but is thanks, not a legal text (its own title "Danke", no "Stand:" line): Kitbitz, fonts, map data and React only. It must never name our stack (backend, framework, tooling), which competitors could copy (owner, 2026-11-29); add a line only for a visible asset source. `/legal/ai` ("KI bei mitda", German and English, since 1.95) says how and why we use AI and what people decide: no legal text either, no provider named, a link to the privacy text for the rest. Every sentence must hold against [AI.md](AI.md) and privacy §§ 7 and 14: change it with them. Status: drafted with the owner 2026-11-26, **not yet checked by a lawyer**.

## Decisions (owner, 2026-11-26)

- Operator: Felix Kinze & Leon Trepesch GbR (not registered as eGbR), USt-IdNr. DE463435130. Editor under § 18 Abs. 2 MStV: Felix Kinze.
- Servers, both in Germany (owner, 2026-12-22; checked by DNS and RIPE): the live backend `serve.mitda.de` with all app data at dashserv.io (Felix Gassan, Realtox Media, Hamburg), the website and the error log at Hetzner. Privacy text §§ 2 and 15 name both; moving a service means changing them. Cloudflare is our DNS provider only (owner, 2026-11-30): nothing is proxied or cached there, no request of a user reaches it, so the privacy text does not name it.
- Minimum age 14; under 18 needs parental consent (§ 107 BGB). **Nothing in the app relies on consent** (Art. 6 Abs. 1 lit. a), so Art. 8 DSGVO (parental consent under 16) never applies there (the one exception is the site's [waitlist](#waitlist-and-the-age-of-16), which is 16+): features run on lit. b, device storage and push on § 25 Abs. 2 Nr. 2 TDDDG, crew signals on lit. f with an off switch. Keep it that way: a feature that needs consent (analytics, ads, marketing mail) needs an age check first.
- Third-party data is credited in the Impressum under "Quellen": map data and imported opening hours (© OpenStreetMap-Mitwirkende, ODbL; imported hours also say "Zeiten: OpenStreetMap" on the place page until someone edits them), weather (DWD), timetable (DELFI e.V. via GTFS.DE, CC BY 4.0; live data CC BY-SA 4.0), stock photos (Wikimedia Commons).
- Pictures are copied to our own storage; clients never load third-party image hosts ([DATA_MODEL.md](DATA_MODEL.md#images)).
- Location ("In der Nähe", the map's locate button) is used on the device only: never sent to our servers, never stored ([ARCHITECTURE.md](ARCHITECTURE.md#location)). Basis: § 25 Abs. 2 Nr. 2 TDDDG, no consent. Privacy text § 12 says so. Pseudonyms (IP, install id, email in bans) are keyed hashes (secret salt); the text calls them "Prüfwert", explained once in § 2. "Meinen Standort verwenden" in the home sheet sends the position once to our own transit server (not stored); § 12 says so. Activating a deal sends the position once to our server to check the guest is within 150 m of the venue; not stored; privacy text § 9 says so (2026-11-27).
- Counting installs (2026-11-30, [NUMBERS.md](NUMBERS.md)): one row per install with its own keyed hash (not joinable to an account), platform, version, region, first and last seen; lit. f, no consent, gone after 90 days unseen; privacy text § 2 "Wie viele mitda nutzen". Off switch since 1.45: Einstellungen → "Nutzung mitzählen" is the objection under Art. 21, for guests too ([NUMBERS.md](NUMBERS.md#the-off-switch)); privacy text §§ 2, 6 and 18 say so. Own counting is not an "Analyse-Tool" in the sense of the site's promise: no third party, no record of what one device did.
- Flags and experiments (2026-12-02, [FLAGS.md](FLAGS.md)): the app sends install id (or the account), platform, version and region to learn which flags apply; nothing of it is stored on the server. Experiments keep only day counts per variant. Lit. f, no consent, same reasoning as counting installs; privacy text § 2 "Neue Funktionen und Varianten", § 3 names the saved answer on the device. Owner decided the privacy page says so.
- Retention: plans + votes 90 days after the plan's evening (1.45; before: after it was made; privacy text § on voting changed with it), rounds 1 day after the event, rate-limit counters 1 day, redemptions, visits and audit log 3 years, closed reports 6 months, notices in the activity list 90 days (read or not), the row of a mail that came in 30 days (one nobody could place 180), a team invite 30 days after it ran out, a refused request without an account 180 days, with its conversation (`convex/retention.ts`, `requests.forget`). Redemptions lose `userId` and `deviceKey` after 90 days (`redemptions.anonymize`, daily), unless the deal's per-guest limit is 'ever' (2026-11-28).

## Changing a text

Since 1.99.0 everything happens in the admin area: **Mehr → Rechtstexte** (`/manage/admin/legal`, `src/screens/manage/admin/legal.tsx`; owner, 2026-12-23: close all loopholes, manage it from the dashboard). No code change, no release.

1. Open the text, "Neue Fassung schreiben", change it. "## " starts a section, an empty line a paragraph, "• " a list item. The editor names the sections that differ. "Entwurf sichern" keeps one draft per text.
2. "Zusammenfassen": the model writes ["Kurz gesagt"](#kurz-gesagt) and what changed, German and English. **Read both against the text.** They can be typed too.
3. Pick the day it starts, publish. A published version is never changed or deleted; the next mistake is the next version.

**Where it lives.** Table `legalTexts`, one row per version after the first; the first is in the code (`convex/lib/legalTexts.ts`, `legalGist.ts`) and never changes once public. Rules in `convex/lib/terms.ts`, functions in `convex/legal.ts`. The pages read the newest version from the server, so every build shows and accepts the same text; the web has it in the server's HTML. Without a connection the first version shows and says so. `?v=<version>` opens an older one ("Alle Fassungen" at the end of each page). Every publish is in the audit log.

| Text | Earliest start | What happens by itself |
|---|---|---|
| Partnerbedingungen | after 30 days (`NOTICE`; the P2B regulation wants at least 15) | [bell, push, mail, card, reminder, gate](#accepting-the-terms) |
| Nutzungsbedingungen | after 30 days | [push, sheet, mail, reminder, gate](#consent-to-changed-terms) for accounts, a card in Entdecken for everyone else |
| Datenschutz | today; an important change before the new processing starts, better 14 days | a card in Entdecken and a push (§ 20), unless switched off for a typo; [no gate, on purpose](#consent-to-changed-terms) |
| Impressum | today | the history |

Fees for partners stay by hand: 2 months and a separate yes ([draft](#fees-for-places-draft)). One version a day per text. The newest text is on the page before its start day too (it says "Gilt ab …"); someone new accepts the newest at once. A shorter notice because a law demands it (§ 12) is not built.

### Suggestions

Owner, 2026-12-25: legal texts change only through the dashboard, also when an agent wrote the wording. So **never edit a first text that is online, never write to `legalTexts`, and don't hand over paragraphs to paste** (a pasted one left "1. >" in the privacy text of 2026-12-25). Since 1.123.1 suggestions live in the backend (`legalProposals`), so sending one needs no app or web deploy:

1. Read the live text first (`legal:page` is public), not only the first one in the code.
2. Write the suggestion into `scripts/legal-proposals.json`: `doc`, `title`, `why` (for the admin: why, and by when it must be online), and `edits`, each `{ from, to }` with `from` standing in the text exactly once. `npm test` checks the file against the first texts.
3. Send it: `node --env-file=.env.local scripts/legal-propose.mjs`. `legal:propose` (internal, admin key only) refuses one that does not fit the newest version, is in already, or adds or removes a section (`convex/lib/legalProposals.ts`). The same title again replaces it. Then empty the file to `[]`: the backend holds what waits.
4. The editor lists what fits the open version and is not in yet; "Übernehmen" puts it into the text, nothing else. The admin reads, sums up and publishes.
5. Once it is published: `node --env-file=.env.local scripts/legal-propose.mjs --withdraw <doc> "<title>"`.

### The notices

Owner, 2026-12-24, mock-up [legal-notices-2.html](../design/mockups/legal-notices-2.html), built in 1.101.0. Every notice about changed terms, for guests and partners, has the same order (`src/components/terms-news.tsx`): "Kurz dein Okay, Lena.", the pink "Neu" with the way into the whole text, "Das bleibt", two dates (until when to agree, what happens without), one button. In the last week: "Dein Okay fehlt noch, Lena.", and the first date is yellow.

- **We persuade by being clear, never by hiding.** What happens without a yes stands right above the button in full, the ways out stay on the gate, no countdown, no guilt. A yes got by a trick is not the provable yes the gate is for.
- **"Neu" names every version the reader missed** since the one they agreed to, **"Das bleibt"** at most three points of "Kurz gesagt" that are word for word the same in their version and the newest (`newsOf` in `convex/lib/legalGist.ts`). So don't reword a point that did not change. Guests see the titles, partners the sentences too: "Kostenlos" alone would promise more than the Partnerbedingungen do ([fees](#fees-for-places-draft)).
- Ask the lawyer: whether "Das bleibt" next to a point can be read as a promise for the future, and the wording of the sentence that ends the contract.

### Kurz gesagt

A few points in our words on top of all four pages, and above the accept button for a new partner (it replaced the fixed five lines there). Written by the task `legal` ([AI.md](AI.md)), refused when it names a number the text does not have or the two languages differ, and published only by a person who can change it. It should put us in a good light **and hold word for word**: a summary rosier than the terms can make a clause a surprise (§ 305c BGB) or misleading (§ 5 UWG). Under it stands that the full text is the binding one.

## Reports

"Stimmt was nicht?" replaces the old mailto ("Inhalt melden"): an entry in the ··· menu at the top right of event and place pages, and of an invitation for its guests ([INVITATIONS.md](INVITATIONS.md#reports-1740)) (`reportItem` in `src/components/legal.tsx`), opens a form (`src/components/report-sheet.tsx`). It is the DSA Art. 16 notice mechanism and the way to flag wrong facts. Backend: `convex/reports.ts`, rules in `convex/lib/report.ts`.

- **Reasons** (fixed): Fällt aus and Zeit falsch (events), Öffnungszeiten falsch (places), Ort/Adresse falsch, Preis falsch, Awareness-Angabe stimmt nicht, Unangemessen oder illegal. An invitation has its own: Spam oder Fake, Beleidigend oder belästigend, Wirkt unsicher oder gefährlich, Unangemessen oder illegal. A short note is optional (500 characters).
- **"Unangemessen oder illegal" is the DSA notice:** the written reason is required; a name and an email are asked for and optional (Art. 16(2)(c) excepts some offences from them, and the article asks us to *enable* notices with these elements, not to refuse ones without; a notice without a name is still better than none). Sending carries the good-faith statement shown under the form (Art. 16(2)(d)), stored as `goodFaith`; a notice from a build before 1.45 has none and the tile says so. The everyday reasons show none of this. With an email we confirm receipt by mail (Art. 16(4); skipped silently without `RESEND_API_KEY`), at most 3 a day per address (the address is anyone's: only a salted hash of it sits in the rate-limit counter for a day; over that the report still counts, the mail is skipped).
- **The decision mail (Art. 16(5)), since 1.45:** "Erledigt" on a report that has an address opens a sheet first: one of three fixed outcomes (content removed, entry changed, no violation) and an optional short reason. `reports.resolve` mails that to the reporter (`decisionMail` in `convex/lib/report.ts`: the decision, the reason, that a person decided, and how to object), then clears name and address. Every other report still closes with one tap. An admin on a build from before 1.45 sends no outcome: for a report with an address `resolve` refuses ('needs outcome', the old build shows its generic error), because closing would delete the address without the mail and it cannot be recovered. The admins are the two founders: update the app. Reports without an address close from any build.
- **No account needed.** 5 reports a day per account, or per IP when signed out (`POST /report`, as the guest vote: only a salted hash of the IP, kept in the rate-limit counter for a day).
- **Round reports** (2026-11-29): *Melden* on a round page is about one person, signed in only (`rounds.report`, 10 a day), with its own reasons (harassment, fake profile, wrong age, feels unsafe, other) and an optional note. Stored as kind `round` with `aboutId` and a `context` line written at the time, since rounds go a day after the event; never shown to venues. The admin can close the round and ban the person from the queue.
- **Stored** (`reports`): kind + id of the item, reason, note, the name, email and good-faith flag (DSA notices only), the reporter's user id if signed in, status, who closed it and when.
- **Who sees it:** admins see everything in the queue. A venue sees open reports about its own places and events on its activity page, never DSA notices, never the email or the reporter.
- **Missing hours.** On a place without hours, "Öffnungszeiten nachschauen" opens the maps app and posts a `noHours` report (no note, not in the form). Each device sends it once per place (`mitda.noHours` in `src/utils/guest.ts`, newest 40); the server keeps at most one open per place and drops repeats before the rate limit. Back in the app, a "Danke!" sheet appears, only when a notice went out.
- **Nothing is hidden automatically.** An admin looks, acts through the normal tools (edit, hide), then closes the report; closing is in the audit log (`admin.report.resolve`).
- **Retention:** name and email are cleared when the report is closed; closed reports are deleted after 6 months (daily cron); account deletion removes the reporter link, the name and the email. Open reports stay until an admin closes them.

## Consent to changed terms

The Nutzungsbedingungen work as the Partnerbedingungen do (owner, 2026-12-23: "do it for all terms, so for the normal users, too"): notice, reminder, then a gate until they agree. Since 1.100.0; before, a sheet asked once and nothing followed.

- **Why the notice is also a termination.** § 13 lets who does not agree go on under the old version *until we end the contract*, which § 10 allows with two weeks' notice. So the sheet and the mail say: agree by the date, or we end the contract on that day. 30 days is more than the two weeks. Without that sentence the gate would break our own terms: **never take it out of `privacy.terms.without` or `accountTermsMail`.**
- **Told by** `legal.tellAccounts` (right after publishing, then daily at 09:45 UTC): a push at once; the mail to who has not had the change on screen three days later (`MAIL_AFTER`, the day's mails are few, at most 40 a run); push and, if it was the mail that told them, mail again a week before. The sheet `/terms-update` opens on the feed once per device and again in the last week.
- **The 30 days are per account** (`users.termsNotice`): from the first of the sheet on screen (`legal.seenByMe`) and a mail the sender took. A push alone starts nothing, a mail that comes back stops the clock.
- **The gate** `/terms-due`: the account pauses. Agree, go on without an account (sign out), get the data, delete the account. Nothing is deleted by us. `TermsAsk` holds it open, except over the legal pages, the ways out, Mein Place, a secured deal and pages that work without an account.
- **On the server** `requireUser` refuses a paused account's changes ('account terms due'). What goes on (`anyway`): a team's work, "Bin daheim", leaving and reporting a round, removing someone from the crew, showing a deal already secured, push tokens. Functions a guest may use too (votes, plans, lists by link) stay open, as they are without an account.
- **Stored:** `users.terms` = version and time. A new account starts on the newest version (signing in shows "Mit der Anmeldung akzeptierst du die Nutzungsbedingungen"); one without the field counts as the first version. **The yes names its version:** the server refuses any but the newest ('terms outdated').
- **Guests** are never asked: for them the terms apply by use (§ 1); they see a card in Entdecken. Banned accounts and accounts still in setup are not asked, admins never locked out.
- **Datenschutz has no gate on purpose.** It informs, nobody agrees to it: asking for a yes would turn it into consent (Art. 6 Abs. 1 lit. a DSGVO), which people could take back and which under 16 needs the parents. A change is announced with a card and a push.

Draft of a clearer § 13 for the lawyer (not in the text yet):

> **13. Änderungen dieser Bedingungen**
> Wollen wir diese Bedingungen ändern, sagen wir dir mindestens 30 Tage vorher in der App oder per E-Mail, was sich ändert, und bitten dich um deine Zustimmung. Schweigen ist keine Zustimmung. Bis zum Stichtag gelten für dich die bisherigen Bedingungen.
> Stimmst du bis dahin nicht zu, endet der Nutzungsvertrag zu deinem Konto am Stichtag; darauf weisen wir dich in der Nachricht hin. Dein Konto pausiert dann. Du kannst später noch zustimmen, deine Daten holen oder dein Konto löschen. Ohne Konto kannst du mitda weiter nutzen.

Ask the lawyer: whether ending the contract in the same message is clear enough (§ 305c, § 307 BGB), for minors too, and how long a paused account may be kept.

## Data access ("Meine Daten")

Art. 15 and 20 DSGVO, since 1.45: Konto → "Meine Daten" (`/my-data`) calls `users.exportData`, which returns one JSON text built by `convex/myData.ts`; the phone hands it to the share sheet as a file (the cached copy is deleted afterwards), the web downloads it. 5 a day per account.

- **In it**, with German labels and a legend on top: profile (with the sign-in mail addresses and the accepted terms version), plans and votes, lists, saved evenings, follows, crew links and nights out, rounds, "Wie war's?" entries, deal redemptions (only while they still name the account, 90 days), reports with name and address, devices and push registrations (platform and dates), in-app notices, venue teams and requests, the Apple and Google sign-ins with their verified address (`signIns`), and the messages the person wrote to us (`messages` by author: their own only; our answers and teammates' messages are other people's words and stay readable in the app's conversation).
- **Left out on purpose:** tokens and device hashes (keys, not information); other people, except the first names of the crew the person sees anyway (people they removed appear as a count); what lives only on the device.
- **Not in the file, by mail on request** (the file's legend and privacy text § 17 say so): the Apple/Google sign-in id (the auth component cannot list it per user), security-log rows and bans, both named in the legend and the privacy text (`securityEvents` has no index by user, and showing fraud signals in full helps evading them), a venue's audit log.
- **What the ranking knows (1.64):** the section "Für deine Tipps" lists what is derived about the person (`taste.tasteFor`: liked categories and traits, the Places that resemble theirs, the Places people with similar taste like) and what the phone keeps for it (what it opened, what it was shown and did not open). The phone sends its part along with the request (`exportData({ device })`); the server puts names to the ids and stores nothing. The switched-off kinds of suggestion are under "Weniger davon".
- **Cannot be in it:** the anonymous outcome rows (`outcomes`, [RANKING.md](RANKING.md) "Learning") carry no account and no device, so there is nothing to look up; the legend says so and names the off switch.
- A new table that holds something about an account belongs in `convex/myData.ts` and in `removeUser` (`convex/users.ts`).

## Waitlist and the age of 16

The launch waitlist is the one thing that runs on consent (lit. a): the launch mail is advertising (§ 7 UWG), which needs consent whatever the GDPR basis, so there is no other basis to move to. Consent of someone under 16 is only valid with the parents (Art. 8 DSGVO, no lower age in Germany), and we cannot check parents on a one-field form. So the list is 16+: "Ab 16 Jahren." stands at the form next to the privacy link (`site.wait.age`), and privacy text § 11 says so. No checkbox and no birth date: a clear statement where the consent is given is the least that does it, and asking the age would collect more data than the list itself. The app stays 14+; a 14-year-old simply gets it at launch.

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

## Fees for places (draft)

Product side: [../PRODUCT.md §12.1](../PRODUCT.md#121-from-free-to-paid-without-losing-venues-owner-2026-12-02). Draft for the written agreement with each partner and, later, the Partnerbedingungen. German, not yet checked by a lawyer. It names no price, discount or date on purpose (PRODUCT §12.1 point 7); ask the lawyer whether a discount without a number binds us enough to be worth promising.

> **Was kostet mitda?**
> Euer Place, eure Events, Reihen, Öffnungszeiten, Beschreibungen, Bilder und Follower sind und bleiben kostenlos.
> Gruppen-Deals sind zurzeit kostenlos. Später kostet jede Gruppe, die ihren Deal vor eurem Personal aktiviert hat, einen festen Betrag, mit einer Obergrenze pro Monat. Ihr zahlt nur für Gruppen, die wirklich bei euch waren.
> Preis, Obergrenze und Startdatum bekommt ihr mindestens **2 Monate** vorher schriftlich. Ihr entscheidet dann selbst: Stimmt ihr zu, laufen eure Deals weiter. Stimmt ihr nicht zu, pausieren eure Deals, euer Eintrag bleibt, und es entstehen keine Kosten.
> Als Gründungspartner (dabei, bevor wir die Gebühren ankündigen) zahlt ihr ab dem Start für eine feste Zeit weniger als Places, die später dazukommen. Wie viel weniger und wie lange, steht in der Ankündigung.
> Was mitda euch bringt, seht ihr jeden Monat in Mein Place, schon während es kostenlos ist.

## § 12 of the Partnerbedingungen (draft)

The § 12 in force does not say what silence means, nor that Mein Place waits for a yes. Draft for the lawyer; not in the text yet, because it is a change itself (a partner who already accepted needs the notice or a new yes):

> **12. Änderungen**
> Wollen wir diese Bedingungen ändern, schicken wir euch die neue Fassung mindestens 30 Tage vor dem Stichtag per E-Mail und sagen euch, was sich ändert. Bis dahin gelten die bisherigen Bedingungen, außer ihr stimmt schon vorher zu.
> Die neue Fassung gilt für euch erst, wenn ihr zustimmt. Schweigen ist keine Zustimmung. Habt ihr bis zum Stichtag nicht zugestimmt, könnt ihr Mein Place erst wieder nutzen, wenn ihr es tut. Euer Place bleibt sichtbar, und bestehende Deals könnt ihr weiter einlösen. Unser Recht, nach Abschnitt 11 zu kündigen, bleibt.
> Seid ihr nicht einverstanden, könnt ihr den Vertrag jederzeit ohne Frist kündigen.
> Verpflichtet uns ein Gesetz oder eine Behörde zu einer Änderung, darf die Frist kürzer sein. Alle Fassungen stehen auf mitda.de/legal/partners.

Ask the lawyer: (1) whether shutting an owner out of Mein Place after the notice period is a restriction that needs reasons under P2B Art. 4, (2) whether the P2B regulation still applies (its repeal was proposed in the Digital Omnibus), (3) whether the text in the mail is the "durable medium" of Art. 3, and whether the app alone is enough for a partner without an address, (4) whether "Kurz gesagt" above the texts is fine as worded.

## Picture rights (owner, 2026-12-02)

Goal: use venues' and organisers' pictures as widely as the law lets us, including ones we pick ourselves from their website and social profiles. Partnerbedingungen § 5 does it:

- **What it covers:** what partners put into mitda, and pictures, videos and texts they (or someone for them) publish about their place or events: website, social profiles, event and ticket pages, press kits. We pick what fits and copy it into our storage.
- **Uses named one by one**, because German law grants only the uses a contract names (§ 31 Abs. 5 UrhG): app, web, share images, previews, widgets, stories, the drop, notifications, social media, press, mitda advertising, online and print. Always tied to that place or event. Edits: crop, scale, stills from video, text and logo overlays, machine translation; never distorting (§ 14 UrhG).
- **Passing rights on** only to our service providers and the platforms we post on, for these uses (Instagram and others take a licence to what we post).
- **The partner vouches** for photographers' and agencies' rights and for consent of people shown (§ 22 KUG); indemnity (§ 10) covers pictures from their own channels.
- **Credit:** named when the partner tells us who; otherwise the partner waives it as far as they may (a photographer's own right to be named can't be waived by the venue, so credit any name the source shows).
- **Off switch:** a partner can switch a picture off or tell us; we remove it within 3 working days. Rights end with the contract; posts already out stay.

Limits no clause fixes: a venue can only grant what it holds. A photographer's picture on a venue's website may carry only a licence for that website; the warranty and indemnity move that risk to the venue, they don't remove it. Pictures of artists, DJs and bands from their agencies are usually press photos for promoting the event, which this use is.

### Accepting the terms

Owner decision 2026-12-03: before 2026-12, no venue accepted the Partnerbedingungen (only the in-app join form had a "Mit dem Absenden akzeptierst du …" line; claims, the public form and admin-made venues had nothing).

- **Gate in Mein Place:** while an owner's yes is due (`termsFrom` in `convex/lib/terms.ts`), `/manage/<org>` shows `TermsGate` (`src/screens/manage/venue/terms.tsx`) instead of the tabs. An owner taps "Zustimmen" (`team.acceptTerms`); managers are told to ask an owner. Staff are never stopped: redeeming at the door can't wait for paperwork. The house venue has nothing to accept.
- **The gist on the gate** is ["Kurz gesagt"](#kurz-gesagt) of the newest version, and "Alles lesen".
- **Stored:** version, time and the accepting user on the venue, plus an audit row (`team.acceptTerms`). Admins can't accept for a venue.
- **Changed terms** (owner, 2026-12-22: "gate until they agree"). `legal.tell` runs right after publishing and daily at 09:15 UTC until every active venue agreed. Each owner gets a row under the bell and a push, and a mail with the whole text in it. "Heute" shows owners a card; nothing is blocked. A week before the gate all of it once more.
- **The 30 days are per venue** (`organizers.termsNotice`) and start only when somebody there could know: when the sender takes the first mail, or when an owner has the card or its page on screen (`legal.seen`). A push alone starts nothing: nobody can prove it arrived. So a venue without any address, with a dead one or without a phone is told at the latest when an owner next opens Mein Place, and until then nothing there can be gated either.
- **A mail that comes back** (`email.bounced`, `email.failed`, `email.suppressed` at `/resend/inbound`) stops the clock it started, unless an owner saw the change in the app. **The sender's webhook must send these events** (Resend → Webhooks, the whole list in [MAIL.md](MAIL.md#what-became-of-a-mail)), or a dead address counts as told.
- **At most 40 mails a run,** within the day's share for such mails; the rest go the next day with their own 30 days.
- **The gate holds on the server too** (`requireRole`): from that moment every change by an owner or manager is refused ('terms due'), whatever build asks. Reads, redeeming by staff, leaving a team and accepting go on. A venue that never accepted any version is refused the same way.
- **Silence is never a yes.** The dashboard lists who has not agreed: not reached first, with the way to the venue's page for a call.
- **Blocking**, for existing partners too (owner, 2026-12-03). Declining means mailing us; § 11 lets them end the contract.
- Ask the lawyer whether a click-to-accept is enough for B2B terms (it usually is, § 310 Abs. 1 BGB).

### Bildfreigabe (for venues that are not partners)

For venues whose events we read but who have no account. Since 2026-12-21 the release is given on the Place's own page, `mitda.de/claim/<code>` ([OUTREACH.md](OUTREACH.md)): the text below (version 1, `RELEASE_VERSION` in `convex/lib/outreach.ts`), a summary of three points, and one sentence above the button. Stored with every yes: the Place, the name typed, an optional photographer, the time and the text's version. A yes that reaches us on paper or in a talk is typed in by an admin with a note where the proof lies. **Change a word of it, raise the version.**

> **Bildfreigabe (Fassung 1)**
> 1. Sie erlauben uns, den Betreibern von mitda (siehe Impressum), Bilder, Videos und Texte zu nutzen, die Sie für Ihren Place selbst öffentlich zeigen: auf Ihrer Website, Ihren Social-Media-Profilen und Ihren Event-Seiten.
> 2. Wir nutzen sie nur, um auf Ihren Place und Ihre Events hinzuweisen: in der mitda-App und auf mitda.de, in Vorschaubildern geteilter Links, in Widgets und Mitteilungen, in unseren Social-Media-Kanälen, gegenüber der Presse und in Werbung für mitda, online und gedruckt.
> 3. Wir dürfen die Inhalte zuschneiden, in der Größe ändern, Standbilder aus Videos nehmen, mit Text und Logo versehen und Texte maschinell übersetzen. Wir entstellen sie nicht.
> 4. Das Recht ist einfach (nicht ausschließlich) und kostenlos. Es gilt, bis Sie es zurücknehmen. Das können Sie jederzeit, über Ihre Seite oder per E-Mail an uns. Wir nehmen Ihre Inhalte dann innerhalb von drei Werktagen heraus. Bereits veröffentlichte Beiträge in sozialen Medien und Gedrucktes müssen wir nicht zurückholen.
> 5. Die Freigabe gilt auch für Inhalte, die wir bis heute schon mit Quellenangabe zeigen.
> 6. Sie bestätigen, dass Sie für Ihren Place entscheiden dürfen, dass Sie uns diese Rechte einräumen dürfen, auch an Fotos, die andere für Sie gemacht haben, und dass abgebildete Personen einverstanden sind.
> 7. Nennen Sie uns einen Fotografen, nennen wir ihn. Steht an der Quelle ein Name, nennen wir ihn ebenfalls.
> 8. Hat Ihr Place einen eigenen Zugang zu mitda, gelten stattdessen die Partnerbedingungen.

What changed against the first draft and why (2026-12-21): the uses are named one by one (§ 31 Abs. 5 UrhG), the signer confirms they may decide for the Place, the release covers what we already show with a credit (point 5), "Sie" as everywhere on the site. A no, or a yes taken back, switches the Place's pictures off at once (`places.picturesOff`).

**How we may ask** ([OUTREACH.md](OUTREACH.md#what-the-legal-check-changed-2026-12-21)): in person, on paper, or as an answer when they wrote first. Not by unasked mail, direct message or contact form (§ 7 Abs. 2 Nr. 2 UWG).

The first draft, kept for the record:

> **Dürfen wir eure Bilder zeigen?**
> Wir zeigen eure Events und euren Place in mitda, der App für Events in Chemnitz. Dafür würden wir gern Bilder, Videos und Texte nutzen, die ihr selbst öffentlich zeigt: auf eurer Website, euren Social-Media-Profilen und Event-Seiten.
> Wir nutzen sie nur, um auf euren Place und eure Events hinzuweisen: in der App, auf mitda.de, in sozialen Medien und in Werbung für mitda. Wir dürfen sie zuschneiden und mit Text versehen, aber nicht entstellen. Das kostet euch nichts und gilt, bis ihr es zurücknehmt. Dann nehmen wir eure Bilder innerhalb von drei Werktagen heraus; bereits geteilte Posts bleiben.
> Mit eurem Ja bestätigt ihr, dass ihr uns diese Bilder überlassen dürft, auch für Fotos, die andere für euch gemacht haben, und dass abgebildete Personen einverstanden sind. Soll ein Fotograf genannt werden, sagt uns wer.
> Passt das? Ein kurzes „Ja“ als Antwort reicht.

## Open before launch

- [ ] **[Legal audit 2026-12-24](../audit/2026-12-24-legal-audit.md)**: what this list missed. First: Google Maps photos on 204 of 214 Places, usage counting without consent, unasked mails, the missing processing contracts. It doubts two lines above: "no Widerrufsbelehrung" and counting installs without consent.
- [ ] **Searches without a result** (2026-12-24, built and off): before the flag `searchMisses` goes on, publish the privacy text with this sentence in § 6, after the one on counting areas and functions: „Findet eine Suche nichts, merken wir uns die gesuchten Wörter und wie oft sie in dieser Woche gesucht wurden, damit wir wissen, was in mitda fehlt: ohne dein Konto, ohne Kennung deines Geräts, ohne IP-Adresse und ohne Uhrzeit. Wir löschen sie nach 13 Wochen (Art. 6 Abs. 1 lit. f DSGVO). Schaltest du „Nutzung mitzählen“ aus, geschieht das nicht.“
- [ ] **Verlosungen** (2026-12-25, built and off, [GIVEAWAYS.md](GIVEAWAYS.md)): have the lawyer check the [drafts and questions below](#verlosungen-drafts), then publish the three texts before the flag `giveaways` goes on.
- [ ] **Pictures from sources** (owner, 2026-11-29, [FINDS.md](FINDS.md#pictures)): found events show the source's own event picture with an automatic credit. A credit is not a licence. Partners are covered by [picture rights](#picture-rights-owner-2026-12-02); venues we only read need the [Bildfreigabe](#bildfreigabe-for-venues-that-are-not-partners) before launch, or a lawyer's OK for the credit-and-takedown approach.
- [ ] **Outreach** ([OUTREACH.md](OUTREACH.md)): ask the lawyer (1) whether the click on `mitda.de/claim/<code>` with a typed name is enough proof of the release, (2) whether the summary plus "Ganzen Text lesen" holds as inclusion of the full text (§ 305 Abs. 2 BGB), (3) whether a card by post with a QR code to a page that also invites to register is fine without consent (§ 7 Abs. 1 UWG), and whether a first message on Instagram to a business ever is, (4) what to do about pictures of identifiable people from sources (§ 22 KUG, Art. 6 DSGVO) beyond taking them down on request.
- [ ] **Picture rights** ([below](#picture-rights-owner-2026-12-02)): have the lawyer check Partnerbedingungen § 5 (scope under § 31 Abs. 5 UrhG, § 307 BGB, the credit waiver under § 13 UrhG, passing rights to platforms) and the Bildfreigabe. Existing partners accept it through the [gate](#accepting-the-terms) (consent instead of the 30 days' notice of § 12).

- [x] Address and phone in `OPERATOR` (2026-11-26).
- [ ] Mailbox hallo@mitda.de must exist and be read (it's the DSA contact point and the report address).
- [ ] **Backups** ([BACKUP.md](BACKUP.md), 2026-12-27): the privacy text does not mention them. It should say that an encrypted copy of all data is kept on our Hetzner server for up to about five weeks, so what someone deletes is gone from there only then. Before the container runs with real people's data.
- [ ] Sign the processing agreements (Art. 28 DSGVO) and the standard contractual clauses the text claims: **dashserv** (holds all app data; no AVV found on its site 2026-12-22, ask for one), Hetzner (AVV in the console), Resend (DPA), Google (Firebase data processing terms with the clauses, for push), Anthropic (DPA and clauses are part of its Commercial Terms, partner Anthropic Ireland, Limited; keep a copy). If one of them is DPF-certified, the text may cite the DPF instead.
- [ ] AI (Anthropic): privacy text § 14 and § 15 (2026-12-21) name what is sent of owners' texts and public pages. **Moderation** ([AI.md](AI.md#moderation), 2026-12-22; owner: guests' public texts may be sent once the privacy text says so): § 7 "Einladungen in Entdecken" (guests) and § 14 (Places' texts and pictures) say what goes there, what never does, that a person always decides, and when the note is deleted. Basis lit. f. The task is off until an admin turns it on: **put the website with this text online first, then flip the switch** (Mehr → KI → Moderation). Anything new that guests can make public needs the text changed before it is sent. **"Lohnt sich das?"** ([AI.md](AI.md#worth-it), 2026-12-27) sends the same words of an invitation, its time and size, and a new Place's request without its sender, for a second purpose (is it worth showing): § 7 and § 14 must name that before its switch goes on; off until then. Ask the lawyer: (1) whether lit. f carries it, also when a host's text says something about health, faith or sexuality (Art. 9 DSGVO), and for children in Places' pictures; (2) whether the request form needs a line of its own about it (today only the privacy text says it); (3) whether DSA Art. 14(1) wants the tool named in the Nutzungsbedingungen § 9 and Partnerbedingungen too ("Über Inhalte und Sperren entscheiden immer Menschen" stays true; a changed text raises `USER_TERMS`); (4) the text on Einladungen (§ 7) and on Google's vectors of places' public descriptions (§ 14, `convex/embed.ts`), both added 2026-12-22.
- [x] Review 2026-12-22 of the whole privacy text against schema, crons and every outside host. Added: Einladungen (§ 7), nights out, "Bin daheim", "Gerne wieder?", saved evenings, learned taste and outcome rows (§ 6), the first birth month we keep (§ 8), brands' numbers (§ 9), mail in place of push, mails and feedback to us (§ 11), brand enquiries, authors, public sources, Google (§ 14). Corrected: push goes straight to Apple and Google, not through Expo (the relay in `convex/lib/send.ts` only serves tokens of builds before 1.69.2, none released). Mails no longer load Google Fonts.
- [ ] **Conversations have no period of their own** (`threads`, `messages`): § 11 says "as long as we need them". Decided 2026-12-29: left as it is for now. What has a period: a request's conversation goes with the request, and `inboundMail` rows go after 30 or 180 days. The same for `outreach`: § 14 promises three years after a release ends, no code does it yet (first due 2029).
- [ ] Apple push: ask the lawyer for the transfer basis to the USA; § 10 names only Apple's own privacy terms.
- [ ] Server log retention ≤ 7 days (reverse proxy and every container), as the privacy text promises. The repo only caps the size (`docker-compose.yml`); the 7 days are a step on the server: [LAUNCH.md §4](../LAUNCH.md#4-production-server) "Logs at most 7 days".
- [ ] OpenFreeMap: check its privacy terms, or self-host the tiles and drop the paragraph.
- [x] Consent to changed Nutzungsbedingungen in the app ([above](#consent-to-changed-terms), 1.45). Ask the lawyer whether "the old version keeps applying, we may give two weeks' notice" is the right consequence of not agreeing.
- [x] Transit ("Wie komm ich heim?"): home on the device, position sent once for "Meinen Standort verwenden", and the night reminder (rounded home, push token, APNs) are in privacy text § 12 (2026-11-27).
- [ ] Reports: the privacy text got a paragraph in §2 (2026-11-26); have the lawyer check it. Since 1.45 the form asks for a name (optional) and carries a good-faith statement (DSA Art. 16(2) lit. c/d), and the decision is mailed ([Reports](#reports)); ask the lawyer whether the name may stay optional, whether a statement by sending is enough or needs a tick, and the wording of the decision mail (Art. 16(5), redress).
- [ ] Presse & Posts ([LINKS.md](LINKS.md)): ask the lawyer whether showing a copied preview picture of a press article or a social post next to its link is fine (link previews are common, but the picture is someone else's work), and whether the headline alone stays within § 87f UrhG. Until then: take a picture down on request ("Bild zeigen" off, or remove the link).
- [ ] Alcohol deals are shown (titles, not details) to people of unknown age, in an app for 14+: ask the lawyer about § 6 Abs. 5 JMStV (alcohol ads must not target or particularly address minors). The cheap fallback is to show the alcohol-free variant until the age is known ([AGE.md](AGE.md#open)).
- [x] Review 2026-11-27: ranking text in Nutzungsbedingungen §5, Partnerbedingungen §9 and Datenschutz §6 now lists every input `convex/lib/rank.ts` uses (the "Nach Zeit" switch it promised is gone since Entdecken v4); Datenschutz names report mails (Resend) and link previews; account deletion clears the user's name from their plans; the rate-limit cleanup no longer stalls on long-lived keys.
- [ ] The start-page cookie (`mitda_seen`, [SITE.md](SITE.md)): it only remembers that this browser has been in the feed, so `mitda.de/` opens the feed next time. The privacy text lists it under the device storage as necessary (§ 25 Abs. 2 Nr. 2 TDDDG); have the lawyer confirm that a preference like this qualifies, or ask before setting it.
- [x] "Wie war's?" ([VISITS.md](VISITS.md)): now privacy text § 13 (2026-11-28). Updated 2026-11-29 for the `away` hint and the check on every app start for tonight's events. Was: the privacy text must name this data before launch: where an account probably was on which night (`visits`), the rating it gave, and the two hints the app records for it (tapped "In den Kalender"; the phone was near the event, decided on the device, the position is never sent). Basis: lit. b for the question and the ranking; the crew line ("Lena fand's super") on lit. f with the `crewVisible` off switch, as the crew signals already are. Retention 3 years, deleted with the account. Also the morning push, and that "Fand nicht statt" files a report.
- [x] Audit 2026-11-28: the texts now name device keys, App Attest / Play Integrity, the security log (90 days) and bans that outlive the account (privacy § 2); the location verdict staff see (§ 9, Partner § 7); login codes, "Weniger davon", in-app notices; the anonymous day counts; APNs/FCM; Apple Maps. Content from places is "not adopted" (Impressum, Terms § 4) and trusted partners publishing without review is stated (Terms § 9 no longer claims every entry is checked by hand, nor "no automatic moderation": ban spreading is automatic). Disclaimers for transit, awareness and weather (Terms § 4), deal limit per night not per day (Terms § 6), meetups at own risk (§ 7), licence for user input (§ 8). Partner duties: permits and safety, true awareness claims, deals they can honour, no excessive-drinking deals, no tobacco/vape/shisha/cannabis/gambling deals, alcohol ages, staff data use; indemnity covers deals. Account deletion now also deletes `devices` and `attestChallenges` rows.
- [x] Waitlist: the form links the privacy text (2026-11-28) and says "Ab 16 Jahren." (1.45, [reasoning](#waitlist-and-the-age-of-16)). Ask the lawyer whether the plain statement is a "reasonable effort" under Art. 8(2).
- [x] Redemptions keep `userId` and `deviceKey` only 90 days (or while an 'ever' limit runs); privacy text § 9 (2026-11-28).
- [x] Site copy no longer promises "kostenlos und bleibt es" / "Nie." (2026-11-28).
- [ ] Error reports ([ERRORS.md](ERRORS.md)): privacy text § 2 got a paragraph (2026-11-28): self-hosted GlitchTip, no IP or account, tokens stripped from URLs, lit. f, 90 days. Before the first DSN goes live: GlitchTip runs on our Hetzner server (else name its host), `GLITCHTIP_MAX_EVENT_LIFE_DAYS=90` is set, and its own request logs keep to the 7 days of § 2.
- [ ] Ask the lawyer: OSM-derived opening hours in our database and ODbL share-alike (derivative vs. collective database).
- [ ] Device id (`src/utils/device.ts`): ANDROID_ID and a keychain id that outlives uninstalling are read without consent, on § 25 Abs. 2 Nr. 2 TDDDG (needed so deal limits can't be dodged by reinstalling). Privacy § 2 and § 3 say so; ask the lawyer whether fraud prevention counts as strictly necessary there.
- [ ] Descriptions ([DESCRIPTIONS.md](DESCRIPTIONS.md), 2026-11-30): (1) found events get a summary the model wrote in its own words from the source (a run of 8 words from the source drops it); ask the lawyer whether that is safe under UrhG, or keep drafts to code-read facts only. (2) Partnerbedingungen: venues grant us the right to show, shorten, edit and machine-translate their text. (3) Privacy text: venue texts go to the model for drafts and translation (no personal data meant; a venue could still type a name).
- [ ] Fees for places ([draft](#fees-for-places-draft)): ask the lawyer (1) whether "bleibt kostenlos" for the listing binds us for good and how to word it so it holds but stays fair to us, (2) the form of the separate fee agreement (in-app acceptance enough for a GbR's B2B customers?), (3) that 2 months' notice satisfies P2B Art. 3 (≥15 days) and the Partnerbedingungen. Then align the Partnerbedingungen ("zurzeit kostenlos") and `/for-places` copy ("Zurzeit nichts.") with the draft: that copy ships, so it needs a version bump.
- [ ] Lawyer review of all four texts.

## Verlosungen: drafts

Drafts of 2026-12-25, **not checked by a lawyer and not published**. The rules people enter under are a managed text of their own (`/legal/giveaways`), the only one that is not online before an admin publishes it (`neverOnline`); until then no Place can offer a giveaway. What the code does is in [GIVEAWAYS.md](GIVEAWAYS.md).

**What we know** (read on gesetze-im-internet.de, 2026-12-25): a promotional draw must be recognisable as one, with its conditions easy to find and clear (§ 6 Abs. 1 Nr. 4 DDG). Prizes that were advertised must be awarded, or a fair equivalent (Annex to § 3 Abs. 3 UWG, Nr. 19). Nobody may be told they won when they did not, or have to pay for the prize (Nr. 31). A business that sends a consumer the impression of having won owes the prize (§ 661a BGB). Apple: the app's developer is the sponsor, and the rules in the app say Apple is not involved (5.3.1, 5.3.2; read in quotes, not on Apple's own page).

**The wording** for the privacy text, the Nutzungsbedingungen and the Partnerbedingungen is in [Suggestions](#suggestions) of the editor (`scripts/legal-proposals.json` until sent), the rules themselves are the start text of "Verlosungen" there.

### Questions for the lawyer

1. We are the host for Apple's sake: do we owe the prize ourselves when a Place does not hand it over (§ 661a BGB, UWG Annex Nr. 19), and is the indemnity enough for a GbR whose partners are liable in person?
2. "Du hast gewonnen" is sent before the winner says yes, and lapses if they don't. Does the push need "wenn du bis … zusagst", or is the page behind it enough?
3. Under 18: the owner wants it open from 14, with the parents' consent named in the rules and in Nutzungsbedingungen § 2 and a higher limit where alcohol is named. Is that enough for a free draw, and may under-18s and adults be in one group?
4. May we exclude passing the prize on, and any say about a refused entry?
5. Does a giveaway need the label "Anzeige", with the Place giving the prize and paying us nothing? With a brand paying?
6. Do the 30 days after the event leave us enough to answer a complaint, and who is responsible for the door list (the Place on its own, or on our behalf)?
7. The balanced lots: is the explanation in the rules clear enough?
8. Tax: do prizes given out by Places touch us?
